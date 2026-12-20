import { backingEvents, harmonyVisits, type cardPlayback, type harmonyChanges } from '../harmony/backing';
import { isCardFace } from '../harmony/cards';
import { isProfile, isRangeLevel } from '../harmony/profiles';
import { harmonyFor } from '../harmony/source';
import { playbackDuration, playbackEventsFrom, type BaseTimeline } from '../playback/timeline';
import type { Part, Score } from '../score';
import type { Accompaniment, PartArrangement, PartMix, PartPlayback, PartTrack, PepperScorePartRoles } from './contract';
import { resolvePartRoles, type Session } from './resolve';
import { record, type Backing, type Diagnostic } from './rules';
import { rolesFor } from './source';

export function labelledScore(score: Score, picked: ReadonlySet<string>): Score {
  const source = rolesFor(score);
  if (!source) return score;
  const labels = new Map([...source.parts.values()].flatMap(part => part.staves.map(staff => [staff.id, staff] as const)));
  return { ...score, parts: score.parts.map(part => {
    const target = labels.get(part.id);
    if (!target) return part;
    const { name, instrument, gmProgram, gmSoundfont } = target;
    return picked.has(part.id) ? { ...part, name } : { ...part, name, instrument, gmProgram, gmSoundfont };
  }) };
}

function requestFor(score: Score, input: unknown, diagnostics: Diagnostic[]): (Omit<Accompaniment, 'shapes'> & { shapes?: unknown }) | undefined {
  if (input === undefined) return;
  const request = record(input);
  const { generate, reference, printReference, profile, rangeLevel, chordVoice, shapes } = request ?? {};
  if (!request || typeof request.staffId !== 'string' || !request.staffId
    || Object.keys(request).some(key => !['staffId', 'generate', 'reference', 'printReference', 'profile', 'rangeLevel', 'chordVoice', 'shapes'].includes(key))
    || (generate !== undefined && (!Array.isArray(generate)
      || !generate.every((fn): fn is Backing => fn === 'chords' || fn === 'bass')))
    || (reference !== undefined && typeof reference !== 'boolean')
    || (printReference !== undefined && typeof printReference !== 'boolean')
    || (chordVoice !== undefined && chordVoice !== 'piano' && !isCardFace(chordVoice))
    || (profile !== undefined && !isProfile(profile)) || (rangeLevel !== undefined && !isRangeLevel(rangeLevel))) {
    diagnostics.push({ origin: 'generation', target: 'accompaniment', reason: 'Invalid accompaniment request' });
    return;
  }
  if (!harmonyFor(score).some(event => event.staffId === request.staffId)) {
    diagnostics.push({ origin: 'generation', target: request.staffId, reason: 'Missing harmony on requested staff' });
    return;
  }
  return { staffId: request.staffId, generate, reference, printReference, profile, rangeLevel, chordVoice, shapes };
}

export function readerRoles(score: Score, options: PepperScorePartRoles, session: Session | undefined,
  hiddenIds: string[], trackVolumes: Record<string, number>) {
  const input = record(options);
  const { arrangement, edition, revision } = input ?? {};
  const diagnostics: Diagnostic[] = [];
  const validId = (id: unknown): id is string => typeof id === 'string' && id.trim().length > 0;
  const valid = validId(arrangement) && validId(edition) && validId(revision);
  if (!valid) diagnostics.push({ origin: 'host', target: 'partRoles', reason: 'Expected arrangement, edition and revision IDs' });
  const identity = valid ? { arrangement, edition, revision } : { arrangement: '', edition: '', revision: '' };
  const request = valid && rolesFor(score) ? requestFor(score, input?.accompaniment, diagnostics) : undefined;
  const chordFace = isCardFace(request?.chordVoice) ? request.chordVoice : undefined;
  const result = resolvePartRoles(score, { ...identity, enabled: true, session,
    host: valid ? input?.bindings : undefined, practice: valid ? input?.practice : undefined, legacy: { hiddenIds, trackVolumes },
    harmonyStaffId: request?.staffId, chordFace, generate: request?.generate, reference: request?.reference || request?.printReference });
  const tracks = new Map(result.tracks.map(track => [track.id, track]));
  const projected = !!result.session && (result.practicing || result.tracks.some(track =>
    track.bound || !track.audible || track.role === 'reference'));
  const reference = result.reference && request?.reference === true && result.screen.includes(request.staffId);
  const printReference = result.reference && !!request && (request.printReference ??
    (result.practicing ? result.printReferences : !!request.reference)) && result.print.includes(request.staffId);
  return { ...result, identity, tracks, projected, reference, printReference,
    diagnostics: [...result.diagnostics, ...diagnostics], staffId: result.harmonyStaffId, profile: result.harmonyStaffId ? request?.profile : undefined, rangeLevel: request?.rangeLevel,
    chordFace, shapes: request?.shapes };
}

export type ReaderRoles = ReturnType<typeof readerRoles>;
type Changes = ReturnType<typeof harmonyChanges>;

export function partMix(roles: ReaderRoles, parts: Part[], changes: Changes, cardDiagnostics?: readonly Diagnostic[]): PartMix {
  const sounds = new Map(parts.map(part => [part.id, part]));
  const tracks: PartTrack[] = Array.from(roles.tracks.values(), track => {
    const { key, id, name, role, visible, audible, print, mixer, mute, gain, bound, generated, controlled } = track;
    const { instrument, gmSoundfont } = sounds.get(id) ?? track;
    const target = 'partId' in track ? { partId: track.partId, staff: track.staff } : {};
    return { key, id, ...target, name, role, function: track.function, visible, audible, print, mixer, mute, gain,
      bound, generated, controlled, instrument, gmSoundfont };
  });
  const diagnostics = [...roles.diagnostics, ...(cardDiagnostics ?? [])];
  for (const [i, { event, diagnostic }] of changes.entries()) {
    const next = changes[i + 1]?.event.position;
    if (roles.chordFace && next?.bar === event.position.bar && next.beat === event.position.beat) continue;
    if (diagnostic) diagnostics.push({ origin: 'generation', target: event.id, reason: diagnostic });
  }
  return { ...roles.identity, tracks, diagnostics, cursor: roles.cursor, reference: roles.reference, printReference: roles.printReference };
}

export function performanceEvents(score: Score, timeline: BaseTimeline, bpm: number, semitones: number,
  changes: Changes, audio: ReadonlySet<string>, from: number, cards?: ReturnType<typeof cardPlayback>) {
  const authored = playbackEventsFrom(timeline, from, bpm, semitones);
  if (!changes.length) return authored;
  const backing = backingEvents(changes, score, timeline, bpm, from, cards).filter(event => audio.has(event.partId));
  return [...authored, ...backing].sort((a, b) => a.startSeconds - b.startSeconds);
}

export function partPlayback(identity: PartArrangement, keys: ReadonlyMap<string, string | undefined>, score: Score,
  timeline: BaseTimeline, bpm: number, semitones: number, changes: Changes, cards?: ReturnType<typeof cardPlayback>): PartPlayback {
  const audio = new Set(keys.keys());
  const events = performanceEvents(score, timeline, bpm, semitones, changes, audio, 0, cards).map(event => ({
    ...('gmSoundfont' in event && event.gmSoundfont && { gmSoundfont: event.gmSoundfont }),
    id: event.partId, key: keys.get(event.partId), noteId: event.noteId,
    startSeconds: event.startSeconds, soundEndSeconds: event.soundEndSeconds, midi: event.midi, velocity: event.velocity,
  }));
  const harmony = changes.length ? harmonyVisits(changes, score, timeline, bpm).flatMap(({ change, occurrence, startSeconds }) =>
    change ? [{ id: change.event.id, occurrence, startSeconds, symbol: change.event.symbol }] : []) : [];
  return { ...identity, bpm, semitones, durationSeconds: playbackDuration(timeline, bpm), events, harmony };
}
