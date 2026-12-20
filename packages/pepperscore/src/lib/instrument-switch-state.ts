// The reader's instrument switch state around `applyInstrumentView` (instrument-view.ts): host settings and saved
// records to per-staff-part switches, the pitch view rule for concert-basis scores, and what playback and the
// highlights read from a switched view. Pure; PepperScore.tsx holds the state.
import { isLevel, isSwitchTarget, type PartState } from './file-state';
import { INSTRUMENT_IDS, INSTRUMENTS, instrumentName, type InstrumentId, type RangeLevel, type SwitchInstrumentId } from './instrument-model';
import { applyInstrumentView, byStart, phrasesOf, pitched, sourcePartOf, switchablePart, tieChainsOf, type InstrumentViewResult, type PartSound, type PartSwitch } from './instrument-view';
import type { BaseTimeline } from './playback/timeline';
import type { Shift } from './range-fit-core';
import { gmProgramForSoundfont, type Part, type Score } from './score';
import { scoreForView, soundingMidi } from './transpose';

export const DEFAULT_RANGE_LEVEL: RangeLevel = 'intermediate';
/** The instruments a pitched part can be switched to: the model's, in its order, without the drum kit. */
export const SWITCH_TARGETS: InstrumentId[] = INSTRUMENT_IDS.filter(isSwitchTarget);
/** The instrument keys of `PepperScoreSettings` (prefs.ts documents them). */
export type InstrumentSettings = { instrument?: SwitchInstrumentId; instruments?: Record<string, SwitchInstrumentId>; rangeLevel?: RangeLevel; autoRange?: boolean };
export type SwitchDefaults = { level: RangeLevel; autoRange: boolean };
type Switches = Record<string, PartSwitch>;

/** Source parts in score order, numbered from 1 by the host (TAB doublings excluded), with their staff parts. */
export function sourcePartsOf(score: Score): { id: string; parts: Part[]; switchable: boolean }[] {
  const sources = new Map<string, Part[]>();
  for (const part of score.parts) if (!part.tabOf) (sources.get(sourcePartOf(part)) ?? sources.set(sourcePartOf(part), []).get(sourcePartOf(part))!).push(part);
  return [...sources].map(([id, parts]) => ({ id, parts, switchable: parts.some(switchablePart) }));
}

export const switchDefaults = (settings: InstrumentSettings): SwitchDefaults => ({
  level: isLevel(settings.rangeLevel) ? settings.rangeLevel : DEFAULT_RANGE_LEVEL,
  autoRange: typeof settings.autoRange === 'boolean' ? settings.autoRange : true,
});

/**
 * The parts `onReady` lists (every staff, TAB doublings excluded), each with its 1-based source part number (the
 * `settings.instruments` key; a grand staff's staves share one) and whether the switch applies to it.
 */
export function readerPartsInfo(score: Score): { id: string; name: string; sourcePart: number; switchable: boolean }[] {
  return sourcePartsOf(score).flatMap((source, index) => source.parts.map(part => ({ id: part.id, name: part.name, sourcePart: index + 1, switchable: switchablePart(part) })));
}

/**
 * The source part a `settings.instruments` key names: digits are the 1-based source part number, anything else a
 * part id (`onReady`'s `parts[].id`, a staff naming its whole source part) or a source part id.
 */
function sourceForKey(sources: ReturnType<typeof sourcePartsOf>, key: string) {
  if (/^\d+$/.test(key)) return sources[Number(key) - 1];
  return sources.find(source => source.id === key || source.parts.some(part => part.id === key));
}

/**
 * The host's instrument per source part id: `instrument` for the first switchable source part, `instruments` over it
 * (keyed by source part number or part id; for one source part, a later key in the object wins).
 */
function chosenInstruments(score: Score, settings: InstrumentSettings): Map<string, InstrumentId> {
  const sources = sourcePartsOf(score);
  const chosen = new Map<string, InstrumentId>();
  const first = sources.find(source => source.switchable);
  if (first && isSwitchTarget(settings.instrument)) chosen.set(first.id, settings.instrument);
  for (const [key, id] of Object.entries(settings.instruments ?? {})) {
    const source = sourceForKey(sources, key);
    if (source?.switchable && isSwitchTarget(id)) chosen.set(source.id, id);
  }
  return chosen;
}

/** As written with the defaults and no octave moves: no entry needed. */
const plain = (entry: PartSwitch, defaults: SwitchDefaults) => !entry.instrument && !entry.sound && !Object.keys(entry.octaves).length && entry.level === defaults.level && entry.autoRange === defaults.autoRange;

/** Apply the ordinary instrument and sound precedence to one staff's switch. */
export function staffSwitch(current: PartSwitch | undefined, patch: Partial<PartSwitch>, defaults: SwitchDefaults): PartSwitch | undefined {
  const entry: PartSwitch = { ...(current ?? { instrument: undefined, ...defaults, octaves: {} }), ...patch };
  if ('instrument' in patch && patch.instrument !== current?.instrument) delete entry.sound;
  return plain(entry, defaults) ? undefined : entry;
}

/**
 * Change one source part's switch on every staff part it has (a grand staff switches together). Choosing another
 * instrument (or As written) drops a picked sound: the instrument's main sound plays again. Choosing the current one
 * keeps it.
 */
export function withSourceSwitch(score: Score, switches: Switches, sourcePart: string, patch: Partial<Omit<PartSwitch, 'octaves'>>, defaults: SwitchDefaults): Switches {
  if (patch.instrument !== undefined && !isSwitchTarget(patch.instrument)) return switches;
  const out = { ...switches };
  for (const part of score.parts) {
    if (sourcePartOf(part) !== sourcePart || part.tabOf || !switchablePart(part)) continue;
    const entry = staffSwitch(out[part.id], patch, defaults);
    if (entry) out[part.id] = entry; else delete out[part.id];
  }
  return out;
}

/** Set the reader's octave moves (by `ScoreNote.id`) of one staff part. */
export function withOctaves(switches: Switches, partId: string, octaves: Record<string, Shift>, defaults: SwitchDefaults): Switches {
  const entry = { ...(switches[partId] ?? { instrument: undefined, ...defaults, octaves: {} }), octaves: { ...octaves } };
  const out = { ...switches };
  if (plain(entry, defaults)) delete out[partId]; else out[partId] = entry;
  return out;
}

/**
 * Drop the reader's "keep as written" pins (an octave override of 0) that the auto-fit plan no longer overrides: after
 * a level, instrument or fit change (or a host change) the plan of the view these switches give may not move that note
 * any more, and a stale pin would keep its staff "non-plain" (a saved entry) and block auto-fit if the plan moves the
 * note again later. A 0 on a note the plan still moves (8vb on an auto-raised phrase: as written) stays, as do 8va / 8vb
 * moves. The view is the reader's: `scoreForView` at `semitones`, in the pitch view `readerPitch` gives these switches.
 */
export function withoutStalePins(score: Score, switches: Switches, view: { scorePitch: 'written' | 'concert'; semitones: number; keyFlip?: boolean }, defaults: SwitchDefaults, staffId?: string): Switches {
  const pinned = Object.entries(switches).filter(([id, entry]) => (!staffId || id === staffId) && Object.values(entry.octaves).some(value => value === 0));
  if (!pinned.length) return switches;
  const { scorePitch } = readerPitch(score, switches, view.scorePitch);
  const { planned } = switchedView(scoreForView(score, scorePitch, view.semitones, view.keyFlip ?? false), switches, scorePitch);
  let out = switches;
  for (const [id, entry] of pinned) {
    const octaves = Object.fromEntries(Object.entries(entry.octaves).filter(([noteId, value]) => value !== 0 || planned[noteId]));
    if (Object.keys(octaves).length !== Object.keys(entry.octaves).length) out = withOctaves(out, id, octaves, defaults);
  }
  return out;
}

/**
 * A staff part's label: its own name and, while it is switched to another instrument, that instrument's short name
 * (the reader shows "Piano → Guitar"). No `switched` when as written, or switched to the instrument the part already is.
 */
export function partLabel(part: Part, switches: Switches): { name: string; switched?: string } {
  const target = switches[part.id]?.instrument;
  if (!target || !switchablePart(part) || target === (part.importedInstrument ?? part.instrument)) return { name: part.name };
  return { name: part.name, switched: instrumentName(target) };
}

/**
 * The octave tool's selection on one staff part: `ids` (ScoreNote ids, score order, whole tie chains), the note the
 * selection started from (`anchor`) and whether a plain click extends it to a passage (only after a single-note pick).
 */
export type OctaveSelection = { partId: string; anchor: string; ids: string[]; extendable: boolean };

/** A part's pitched notes in score order with their (measure, start) positions. */
function notePositions(part: Part): Map<string, [number, number]> {
  const positions = new Map<string, [number, number]>();
  part.measures.forEach((measure, index) => {
    for (const note of byStart(measure)) if (pitched(note)) positions.set(note.id, [index, note.start]);
  });
  return positions;
}
const before = (a: [number, number], b: [number, number]) => a[0] - b[0] || a[1] - b[1];
/** `ids` deduplicated, in score order. */
function inScoreOrder(positions: Map<string, [number, number]>, ids: Iterable<string>): string[] {
  const wanted = new Set(ids);
  return [...positions.keys()].filter(id => wanted.has(id));
}

/**
 * A click on a note with the octave tool on. A note of a switchable part selects its tie chain; with `extend`
 * (Shift-click), or a plain click after a single-note pick in the same part, it selects every note of that part whose
 * (measure, start) lies between the anchor and this note, in all voices, each with its tie chain. A note the tool can't
 * move (a rest, a drum or TAB staff) keeps the selection.
 */
export function selectOctaveNote(score: Score, current: OctaveSelection | null, noteId: string, extend: boolean): OctaveSelection | null {
  const part = score.parts.find(item => !item.tabOf && switchablePart(item) && item.measures.some(measure => measure.notes.some(note => note.id === noteId)));
  const positions = part && notePositions(part);
  const at = positions?.get(noteId);
  if (!part || !positions || !at) return current;
  const chainOf = tieChainsOf(part);
  const from = current?.partId === part.id && (extend || current.extendable) ? positions.get(current.anchor) : undefined;
  if (!current || !from) return { partId: part.id, anchor: noteId, ids: chainOf(noteId), extendable: true };
  const [low, high] = before(from, at) <= 0 ? [from, at] : [at, from];
  const inside = [...positions].filter(([, position]) => before(position, low) >= 0 && before(position, high) <= 0).flatMap(([id]) => chainOf(id));
  return { partId: part.id, anchor: current.anchor, ids: inScoreOrder(positions, inside), extendable: false };
}

/** "Select phrase": the selection widened to the auto-fit phrases (`phrasesOf`) that contain any of its notes. */
export function selectOctavePhrase(score: Score, selection: OctaveSelection): OctaveSelection {
  const part = score.parts.find(item => item.id === selection.partId);
  if (!part) return selection;
  const selected = new Set(selection.ids);
  const phrases = phrasesOf(part).filter(phrase => phrase.some(id => selected.has(id)));
  return { ...selection, ids: inScoreOrder(notePositions(part), [...selection.ids, ...phrases.flat()]), extendable: false };
}

/**
 * 8va / 8vb on the selected notes, from where each is shown (`shifts`: auto-fit and the reader's moves): the new shift
 * (kept within ±12) is stored as the note's override, 0 included (a note auto-fit moved goes back as written); a
 * shift auto-fit alone gives (`planned`) needs no override and drops it.
 */
export function steppedOctaves(octaves: Record<string, Shift>, ids: string[], step: 12 | -12, shifts: Record<string, Shift> = {}, planned: Record<string, Shift> = {}): Record<string, Shift> {
  const out = { ...octaves };
  for (const id of ids) {
    const next = Math.max(-12, Math.min(12, (shifts[id] ?? 0) + step)) as Shift;
    if (next === (planned[id] ?? 0)) delete out[id]; else out[id] = next;
  }
  return out;
}

/**
 * A Sound pick on a staff part: while the part is switched it only overrides the instrument's main sound (the switch
 * itself is kept); undefined when the part is not switched (the pick then changes the part's own sound).
 */
export function withSound(switches: Switches, partId: string, sound: PartSound): Switches | undefined {
  const entry = switches[partId];
  if (!entry?.instrument) return undefined;
  return { ...switches, [partId]: { ...entry, sound: { instrument: sound.instrument, ...(sound.gmSoundfont ? { gmSoundfont: sound.gmSoundfont } : {}) } } };
}

/** The host's settings as switches (a score without a saved record). */
export function switchesFromSettings(score: Score, settings: InstrumentSettings): Switches {
  const defaults = switchDefaults(settings);
  let out: Switches = {};
  for (const [source, instrument] of chosenInstruments(score, settings)) out = withSourceSwitch(score, out, source, { instrument }, defaults);
  return out;
}

/** A host settings change: only the changed keys are applied again (the reader's other choices stay). */
export function applyHostSwitchChange(score: Score, current: Switches, previous: InstrumentSettings, next: InstrumentSettings): Switches {
  const defaults = switchDefaults(next);
  const before = chosenInstruments(score, previous), after = chosenInstruments(score, next);
  let out = current;
  for (const source of sourcePartsOf(score)) {
    if (before.get(source.id) !== after.get(source.id)) out = withSourceSwitch(score, out, source.id, { instrument: after.get(source.id) }, defaults);
  }
  const level = previous.rangeLevel !== next.rangeLevel && isLevel(next.rangeLevel) ? next.rangeLevel : undefined;
  const autoRange = previous.autoRange !== next.autoRange && typeof next.autoRange === 'boolean' ? next.autoRange : undefined;
  if (level !== undefined || autoRange !== undefined) out = Object.fromEntries(Object.entries(out).map(([id, entry]) => [id, { ...entry, ...(level ? { level } : {}), ...(autoRange !== undefined ? { autoRange } : {}) }]));
  return out;
}

/**
 * A fingerprint of the host's instrument settings, saved with the record (`FileState.hostInstruments`): only the usable
 * keys, `instruments` as [key, id] pairs sorted by key. Undefined when the host gives none.
 */
export function hostInstrumentKey(settings: InstrumentSettings): string | undefined {
  const out: Record<string, unknown> = {};
  if (isSwitchTarget(settings.instrument)) out.instrument = settings.instrument;
  const given = settings.instruments && typeof settings.instruments === 'object' && !Array.isArray(settings.instruments) ? Object.entries(settings.instruments) : [];
  const instruments = given.filter(([, id]) => isSwitchTarget(id)).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  if (instruments.length) out.instruments = instruments;
  if (isLevel(settings.rangeLevel)) out.rangeLevel = settings.rangeLevel;
  if (typeof settings.autoRange === 'boolean') out.autoRange = settings.autoRange;
  return Object.keys(out).length ? JSON.stringify(out) : undefined;
}

/**
 * The host's instrument settings applied again over restored switches: every switchable source part takes the host's
 * instrument (or As written), level and fit. A part whose instrument changes loses its octave moves (and its picked
 * sound); a part whose instrument stays keeps them.
 */
export function withHostSwitches(score: Score, switches: Switches, settings: InstrumentSettings): Switches {
  const defaults = switchDefaults(settings);
  const chosen = chosenInstruments(score, settings);
  let out = switches;
  for (const source of sourcePartsOf(score)) {
    if (!source.switchable) continue;
    const instrument = chosen.get(source.id);
    const changed = source.parts.filter(part => switchablePart(part) && out[part.id]?.instrument !== instrument).map(part => part.id);
    out = withSourceSwitch(score, out, source.id, { instrument, level: defaults.level, autoRange: defaults.autoRange }, defaults);
    for (const id of changed) if (out[id]) out = withOctaves(out, id, {}, defaults);
  }
  return out;
}

/**
 * The switches a score opens with. Without a saved record, the host's settings. With one, its switches, unless the
 * host's instrument settings changed since it was saved (`hostInstrumentKey` differs from `hostInstruments`): then the
 * host's are applied again over it (`withHostSwitches`), so a teacher's new instrument reaches returning readers. A host
 * that gives no instrument settings, or the same ones, leaves the reader's saved choices.
 */
export function switchesOnLoad(score: Score, saved: { parts: Record<string, PartState>; hostInstruments?: string } | null, settings: InstrumentSettings): Switches {
  if (!saved) return switchesFromSettings(score, settings);
  const restored = switchesFromSaved(score, saved.parts, switchDefaults(settings));
  const host = hostInstrumentKey(settings);
  return host === undefined || host === saved.hostInstruments ? restored : withHostSwitches(score, restored, settings);
}

/**
 * Switches restored from a saved record's parts (already validated by file-state.ts). The staves of a source part
 * switch together, so they are normalised to its first staff with a saved switch (instrument, level, fit): a staff
 * whose switch differs or was dropped takes it, keeping its own octave moves (and its sound when the instrument matches).
 * A staff left as written with the defaults and no octave moves gets no entry, as `withSourceSwitch` would leave it.
 */
export function switchesFromSaved(score: Score, parts: Record<string, PartState>, defaults: SwitchDefaults = switchDefaults({})): Switches {
  const out: Switches = {};
  for (const source of sourcePartsOf(score)) {
    const staves = source.parts.filter(switchablePart);
    const lead = staves.map(part => parts[part.id]?.switch).find(Boolean);
    if (!lead) continue;
    for (const part of staves) {
      const saved = parts[part.id]?.switch;
      const sound = saved?.sound && saved.instrument === lead.instrument && lead.instrument ? { sound: { ...saved.sound } } : {};
      const entry: PartSwitch = { instrument: lead.instrument, level: lead.level, autoRange: lead.autoRange, octaves: { ...saved?.octaves }, ...sound };
      if (!plain(entry, defaults)) out[part.id] = entry;
    }
  }
  return out;
}

/**
 * The saved pitch view to restore. A concert-basis score used to be forced to (and saved as) concert pitch while no
 * part was switched to a transposing instrument, so a saved 'concert' there was never the reader's choice: it opens as
 * 'written', and a later switch to a B♭/E♭ instrument shows its written pitch.
 */
export function restoredScorePitch(score: Score, switches: Switches, saved: 'written' | 'concert'): 'written' | 'concert' {
  return saved === 'concert' && readerPitch(score, switches, saved).forcedConcert ? 'written' : saved;
}

/** Whether a part is switched to an instrument whose written pitch differs from its sounding pitch. */
const switchedToTransposing = (part: Part, switches: Switches) => {
  const target = switches[part.id]?.instrument;
  return !!target && switchablePart(part) && INSTRUMENTS[target].transposition.semitones !== 0;
};

/**
 * The pitch view the reader shows. Verovio can only move written pitch to sounding, so a concert-basis score is shown
 * at concert pitch, unless a part is switched to a transposing instrument (it shows its written pitch by default).
 */
export function readerPitch(score: Score, switches: Switches, preferred: 'written' | 'concert') {
  const concertBasis = score.parts.some(part => part.pitchBasis === 'concert');
  const switchedTransposing = score.parts.some(part => switchedToTransposing(part, switches));
  const forcedConcert = concertBasis && !switchedTransposing;
  const hasTransposingParts = switchedTransposing || score.parts.some(part => part.transposition?.semitones || part.measures.some(measure => measure.transposition?.semitones));
  return { scorePitch: forcedConcert ? 'concert' as const : preferred, concertBasis, forcedConcert, switchedTransposing, hasTransposingParts };
}

/**
 * The Pitch panel's hint for the pitch view `readerPitch` gives. In a concert-basis score the Transposing view moves
 * only the parts switched to a transposing instrument: every other part (a transposing one included) stays at concert pitch.
 */
export function pitchHint(view: ReturnType<typeof readerPitch>): string {
  const playback = 'Playback stays at concert pitch.';
  if (view.forcedConcert) return `This score is written at concert pitch, so it is shown at concert pitch. ${playback}`;
  if (view.concertBasis) return `This score is written at concert pitch: Transposing shows switched parts at their instrument's written pitch and the other parts at concert pitch; Concert shows sounding pitches. ${playback}`;
  if (!view.hasTransposingParts) return 'This score has no instrument transposition data, so both views match.';
  return `Transposing shows written parts; Concert shows sounding pitches.${view.switchedTransposing && view.scorePitch === 'written' ? ' Switched parts show their instrument\'s written pitch.' : ''} ${playback}`;
}

/** The switched view of `scoreForView`'s result (the switch runs last); with no switches, that result itself. */
export function switchedView(viewed: Score, switches: Switches, scorePitch: 'written' | 'concert', ukuleleStaff?: string): InstrumentViewResult {
  if (!Object.keys(switches).length) return { score: viewed, moved: [], outOfRange: [], shifts: {}, planned: {}, staves: {}, hiddenTab: [] };
  return applyInstrumentView(viewed, switches, scorePitch, ukuleleStaff);
}

/** Internal highlights of a switched view, applied before the host's. */
export function switchHighlights(view: InstrumentViewResult): { ids: string[]; className: string }[] {
  return [{ ids: view.moved, className: 'ps-transposed' }, { ids: view.outOfRange, className: 'ps-out-of-range' }].filter(item => item.ids.length);
}

/**
 * The performance with the switched (or octave-moved) parts' events at the view's sounding pitch. The base timeline
 * is the source score's, at 0 semitones (playback adds `semitones`), so every other part keeps its events as before;
 * the view's pitches already include `semitones`, so they are taken back out here.
 */
export function switchedTimeline(base: BaseTimeline, view: InstrumentViewResult, semitones: number): BaseTimeline {
  if (!Object.keys(view.staves).length) return base;
  const midi = new Map<string, number>();
  for (const part of view.score.parts) {
    if (!view.staves[part.id]) continue;
    const shift = part.clef === 'percussion' ? 0 : semitones;
    for (const measure of part.measures) for (const note of measure.notes) note.pitches.forEach((p, index) => {
      if (!p.unpitched) midi.set(`${note.id}:${index}`, soundingMidi(part, measure, p, 0) - shift);
    });
  }
  return { ...base, events: base.events.map(event => {
    const value = midi.get(`${event.noteId}:${event.pitchIndex}`);
    return value === undefined || value === event.midi ? event : { ...event, midi: value };
  }) };
}

/**
 * Parts to play with: a part switched to an instrument plays the target's sound (the view part's), or the sound the
 * reader picked for it while switched (`PartSwitch.sound`).
 */
export function switchedSoundParts(parts: Part[], view: InstrumentViewResult, switches: Switches): Part[] {
  if (!parts.some(part => switches[part.id]?.instrument)) return parts;
  const shown = new Map(view.score.parts.map(part => [part.id, part]));
  return parts.map(part => {
    const entry = switches[part.id];
    if (!entry?.instrument) return part;
    if (entry.sound) return { ...part, instrument: entry.sound.instrument, gmProgram: entry.sound.gmSoundfont ? gmProgramForSoundfont(entry.sound.gmSoundfont) : undefined, gmSoundfont: entry.sound.gmSoundfont };
    const target = shown.get(part.id);
    return target ? { ...part, instrument: target.instrument, gmProgram: target.gmProgram, gmSoundfont: target.gmSoundfont } : part;
  });
}
