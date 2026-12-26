import { pitch, type Part, type Pitch, type Score, type ScoreNote } from '../score';
import { referenceLayer } from '../notation/document';
import { accidentalDisplay, chordSpellingInterval, parseInterval, transposeSpelled } from '../notation/respell';
import { transposeInterval, type SpellingKey } from '../spelling';
import { referencePlan, type ScorePitchView } from '../transpose';
import { compareFraction, fractionValue, parseFraction, type Fraction } from '../playback/fraction';
import { generatedSegments, measureLengths, roadmapSlices } from '../playback/roadmap';
import { playbackScale, type BaseTimeline, type PerformanceEvent, type PlaybackPosition } from '../playback/timeline';
import { selectReference } from './profile-reference';
import { pianoVoicing, referenceChord } from './piano';
import { harmonyFor } from './source';
import { cardKeys } from './card-key';
import { CARD_SOUND, cardResolver, missingShape, PIANO_SOUND } from './cards';
import type { CardFace } from '../part-roles/contract';

export const CHORDS = 'backing:chords', BASS = 'backing:bass';
export type SoundPart = Pick<Part, 'id' | 'instrument' | 'gmSoundfont'> & { held?: boolean };
export const backingParts: SoundPart[] = [
  { id: CHORDS, instrument: 'piano', gmSoundfont: 'acoustic_grand_piano', held: true },
  { id: BASS, instrument: 'double-bass', gmSoundfont: 'acoustic_bass', held: true },
];

export const cardVoice: SoundPart = { id: CHORDS, instrument: 'guitar', gmSoundfont: CARD_SOUND, held: true };

export function harmonyChanges(score: Score, staffId: string, view: ScorePitchView, semitones: number, flip: boolean) {
  const authored = harmonyFor(score).filter(event => event.staffId === staffId);
  if (!authored.length) return [];
  const { source, key } = referencePlan(score, view, semitones, flip);
  const move = parseInterval(transposeInterval(source.tonic, key.tonic, semitones));
  const changes = authored.flatMap(event => {
    const beat = parseFraction(event.position.beat);
    if (!beat) return [];
    const notes = event.kind === 'none' ? undefined : pianoVoicing(event, move, view === 'concert');
    const diagnostic = notes || event.kind === 'none' ? undefined : `Unsupported harmony ${event.symbol || event.kind} (${event.id})`;
    return [{ event, bar: event.position.bar, beat, notes, diagnostic, move }];
  });
  return changes.sort((a, b) => a.bar - b.bar || compareFraction(a.beat, b.beat));
}
type Change = ReturnType<typeof harmonyChanges>[number];

type ReferenceView = {
  range: { low: number; high: number };
  maxSpan: number;
  writtenSemitones: (bar: number) => number;
  keyAt: (bar: number) => SpellingKey;
  respells: boolean;
};

export function profiledReference(changes: Change[], view: ReferenceView) {
  let previous: number[] | undefined;
  return changes.map((change, index) => {
    const { event, bar, beat } = change;
    const next = changes[index + 1];
    const replaced = next?.bar === bar && compareFraction(next.beat, beat) === 0;
    const chord = replaced ? undefined : referenceChord(event, change.move);
    const stack = chord && selectReference(chord, view.range, view.maxSpan, previous);
    let reference: Pitch[] | undefined;
    if (stack && chord) {
      previous = stack.map(note => note.midi);
      const semitones = view.writtenSemitones(bar);
      const key = view.respells ? view.keyAt(bar) : undefined;
      const written = chordSpellingInterval(chord.root, semitones, chord.authoredRoot, key);
      const { bass, authoredBass } = chord;
      reference = stack.map(note => {
        // The label spells a slash separately when it names another tone in the stack.
        const interval = bass && authoredBass && (note.midi - bass.midi) % 12 === 0 && (note.midi - chord.root.midi) % 12 !== 0
          ? chordSpellingInterval(note, semitones, authoredBass, key)
          : written;
        const shown = transposeSpelled(note, interval);
        return pitch(shown.step, shown.octave, shown.alter);
      });
    }
    const diagnostic = chord && !reference ? `Chord reference outside the profile limits (${event.id})` : change.diagnostic;
    return { ...change, reference, diagnostic };
  });
}

/** One visual stack per change. No synthetic part or note enters the source score. */
export function referenceLayers(part: Part, changes: (Change & { reference?: Pitch[] })[], profiled = false, keyAt?: (bar: number) => SpellingKey) {
  const measures = part.measures.map(({ beats }) => ({ beats, notes: new Array<ScoreNote>() }));
  let previous: string | undefined;
  for (const [i, change] of changes.entries()) {
    const { bar, beat, notes } = change;
    const stack = profiled ? change.reference : notes?.reference;
    const next = changes[i + 1];
    if (next?.bar === bar && compareFraction(next.beat, beat) === 0) continue;
    const key = stack?.map(note => [note.step, note.octave, note.alter].join('/')).join();
    if (key === previous) continue;
    previous = key;
    const measure = measures[bar];
    const start = fractionValue(beat);
    if (!stack || !measure || start >= measure.beats) continue;
    const last = measure.notes.at(-1);
    if (last) last.duration = Math.min(last.duration, start - last.start);
    measure.notes.push({
      id: `reference-${bar}-${measure.notes.length}`, start, duration: Math.min(1, measure.beats - start),
      pitches: stack.map(note => ({ ...note, accidental: note.alter < 0 ? 'flat' : note.alter > 0 ? 'sharp' : undefined })),
    });
  }
  return measures.map((measure, bar) => {
    if (keyAt && measure.notes.length) {
      const entries = measure.notes.flatMap(note => note.pitches.map(pitch => ({ pitch, onset: note.start, key: keyAt(bar) })));
      accidentalDisplay(entries).forEach((written, index) => {
        entries[index].pitch.accidental = written ? 'written' : undefined;
      });
    }
    return referenceLayer(measure.notes, measure.beats);
  });
}

type Attack = Pick<PerformanceEvent, 'partId' | 'midi' | 'velocity' | 'startSeconds' | 'soundEndSeconds'> & { noteId?: string; gmSoundfont?: string };
type Visit = {
  change: Change | undefined;
  bar: number;
  beat: Fraction;
  occurrence: number;
  startSeconds: number;
  restart: boolean;
  sourceOccurrence?: number;
  onset?: boolean;
};

function timeAt(points: PlaybackPosition[], beat: number) {
  // At fermatas the duplicate position after the hold is the next onset.
  const next = points.findIndex(point => point.measureBeat > beat + 1e-9);
  if (next < 0) return points.at(-1)!.seconds;
  const a = points[next - 1] ?? points[0], b = points[next];
  if (beat <= a.measureBeat) return a.seconds;
  return a.seconds + (beat - a.measureBeat) / (b.measureBeat - a.measureBeat) * (b.seconds - a.seconds);
}

export function harmonyVisits(changes: Change[], score: Score, timeline: BaseTimeline, bpm: number): Visit[] {
  const byBar = new Map<number, Change[]>();
  for (const change of changes) {
    const bar = byBar.get(change.bar);
    if (bar) bar.push(change);
    else byBar.set(change.bar, [change]);
  }
  const byVisit = new Map<string, PlaybackPosition[]>();
  for (const point of timeline.positions) {
    const key = `${point.measureIndex}:${point.occurrence}`;
    const points = byVisit.get(key);
    if (points) points.push(point);
    else byVisit.set(key, [point]);
  }
  const scale = playbackScale(timeline, bpm);
  const visits: Visit[] = [];
  let current: Change | undefined;
  const performed = new Map<Change, number>();
  let previous: ReturnType<typeof roadmapSlices>[number] | undefined;
  for (const slice of roadmapSlices(generatedSegments(timeline.roadmap), measureLengths(score))) {
    const { measureIndex, occurrence, from, to } = slice;
    const points = byVisit.get(`${measureIndex}:${occurrence}`)!;
    const bar = byBar.get(measureIndex) ?? [];
    const atEntry = bar.some(change => compareFraction(change.beat, from) === 0);
    const backward = previous !== undefined && (measureIndex < previous.measureIndex
      || (measureIndex === previous.measureIndex && compareFraction(from, previous.to) < 0));
    if (!slice.linearIn) {
      if (!previous || backward) {
        // Backward entries restore written harmony. Forward skips carry the last played harmony.
        current = changes.findLast(change => change.bar < measureIndex
          || (change.bar === measureIndex && compareFraction(change.beat, from) < 0));
      }
      if (!atEntry) visits.push({ change: current, bar: measureIndex, beat: from, occurrence, startSeconds: points[0].seconds * scale, restart: backward,
        sourceOccurrence: current && performed.get(current) });
    }
    for (const [i, change] of bar.entries()) {
      const entry = compareFraction(change.beat, from);
      if (entry < 0 || compareFraction(change.beat, to) >= 0) continue;
      current = change;
      const startSeconds = timeAt(points, fractionValue(change.beat)) * scale;
      const next = bar[i + 1];
      const onset = !next || compareFraction(change.beat, next.beat) !== 0;
      const sourceOccurrence = onset ? (performed.get(change) ?? -1) + 1 : undefined;
      if (sourceOccurrence !== undefined) performed.set(change, sourceOccurrence);
      visits.push({ change, bar: measureIndex, beat: change.beat, occurrence, startSeconds, restart: backward && entry === 0, sourceOccurrence, onset });
    }
    previous = slice;
  }
  return visits;
}

export type CardContext = {
  face: CardFace;
  capo: number;
  resolver: ReturnType<typeof cardResolver>;
  staff: number;
  attributes: Parameters<typeof cardKeys>[0];
  semitones: number;
  flip: boolean;
  spellingIntervals?: Parameters<typeof cardKeys>[4];
};

export function cardPlayback(changes: Change[], score: Score, timeline: BaseTimeline, bpm: number, context: CardContext) {
  const { face, capo, resolver, attributes, staff, semitones, flip, spellingIntervals } = context;
  const keyFor = cardKeys(attributes, staff, semitones, flip, spellingIntervals);
  const slots = new Map(changes.map(change => {
    const key = keyFor(change.event);
    return [change, key && { ...key, capo, face }] as const;
  }));
  const diagnostics = new Map<string, ReturnType<typeof missingShape>[1]>();
  const onsets = new Map<string, NonNullable<ReturnType<typeof slots.get>>>();
  const visits = harmonyVisits(changes, score, timeline, bpm);
  const resolved = new Map<Visit, { notes: number[]; sound?: string; card?: ReturnType<typeof resolver.choose> }>();
  for (const [i, visit] of visits.entries()) {
    const { change, sourceOccurrence, onset } = visit;
    if (!change || visits[i + 1]?.startSeconds === visit.startSeconds) continue;
    const slot = slots.get(change);
    if (!slot) continue;
    if (onset) onsets.set(JSON.stringify([change.event.id, sourceOccurrence]), slot);
    const card = resolver.choose(slot, change.event.id, sourceOccurrence);
    if ('reason' in card) {
      const [key, diagnostic] = missingShape(slot, card.reason, change.event.id);
      diagnostics.set(key, diagnostic);
      resolved.set(visit, { notes: pianoVoicing(change.event, change.move, true, true)?.chords ?? [], sound: PIANO_SOUND, card });
    } else {
      resolved.set(visit, { notes: card.pitches.map(pitch => pitch.midi), card });
    }
  }
  const eventSlots = new Map<string, NonNullable<ReturnType<typeof slots.get>>>();
  for (const [change, slot] of slots) if (slot) eventSlots.set(change.event.id, slot);
  const shadowed = new Set<string>();
  for (const [i, change] of changes.entries()) {
    const next = changes[i + 1];
    if (next?.bar === change.bar && compareFraction(change.beat, next.beat) === 0) shadowed.add(change.event.id);
  }
  const stale = resolver.stale(onsets, eventSlots, shadowed, capo, face);
  return { visits, resolved, gaps: [...diagnostics.values()], stale, rejected: resolver.rejected };
}

export function backingEvents(changes: Change[], score: Score, timeline: BaseTimeline, bpm: number, from: number,
  cards?: ReturnType<typeof cardPlayback>): Attack[] {
  const end = timeline.pieceEnd * playbackScale(timeline, bpm);
  const events: Attack[] = [];
  const held = new Map<string, Attack[]>();
  const visits = cards?.visits ?? harmonyVisits(changes, score, timeline, bpm);
  for (const [i, visit] of visits.entries()) {
    const { change, startSeconds, restart } = visit;
    if (visits[i + 1]?.startSeconds === startSeconds) continue;
    // Bass and authored tracks keep their existing pitches. A missing card only changes the Chords voice.
    const notes = change?.notes;
    const resolved = cards?.resolved.get(visit);
    const chordPitches = resolved?.notes ?? notes?.chords ?? [];
    for (const [partId, midis, gmSoundfont] of [[CHORDS, chordPitches, resolved?.sound], [BASS, notes ? [notes.bass] : [], undefined]] as const) {
      const previous = held.get(partId) ?? [];
      if (!restart && previous.length === midis.length
        && previous.every((attack, i) => attack.midi === midis[i] && attack.gmSoundfont === gmSoundfont)) continue;
      for (const attack of previous) attack.soundEndSeconds = startSeconds;
      const attacks = midis.map(midi => ({
        partId, midi, velocity: 82, startSeconds: Math.max(startSeconds, from), soundEndSeconds: end,
        ...(gmSoundfont && { gmSoundfont }),
      }));
      held.set(partId, attacks);
      events.push(...attacks);
    }
  }
  return events.filter(event => event.soundEndSeconds - event.startSeconds > 1e-8);
}
