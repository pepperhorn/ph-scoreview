import { backingEvents, harmonyVisits, type harmonyChanges } from '../harmony/backing';
import { harmonyFor } from '../harmony/source';
import { playbackDuration, playbackEventsFrom, type BaseTimeline } from '../playback/timeline';
import type { Part, Score } from '../score';
import type { Accompaniment, PartArrangement, PartMix, PartPlayback, PartTrack, PepperScorePartRoles } from './contract';
import { resolvePartRoles, type Session } from './resolve';
import { record, type Diagnostic } from './rules';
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

function requestFor(score: Score, input: Accompaniment | undefined, diagnostics: Diagnostic[]) {
  if (input === undefined) return;
  const request = record(input);
  if (!request || typeof request.staffId !== 'string' || !request.staffId
    || Object.keys(request).some(key => !['staffId', 'generate', 'reference', 'printReference'].includes(key))
    || (request.generate !== undefined && (!Array.isArray(request.generate)
      || request.generate.some(fn => fn !== 'chords' && fn !== 'bass')))
    || [request.reference, request.printReference].some(value => value !== undefined && typeof value !== 'boolean')) {
    diagnostics.push({ origin: 'generation', target: 'accompaniment', reason: 'Invalid accompaniment request' });
    return;
  }
  if (!harmonyFor(score).some(event => event.staffId === request.staffId)) {
    diagnostics.push({ origin: 'generation', target: request.staffId, reason: 'Missing harmony on requested staff' });
    return;
  }
  return input;
}

export function readerRoles(score: Score, options: PepperScorePartRoles, session: Session | undefined,
  hiddenIds: string[], trackVolumes: Record<string, number>) {
  const { arrangement, edition, revision } = options;
  const diagnostics: Diagnostic[] = [];
  const valid = [arrangement, edition, revision].every(id => typeof id === 'string' && id.trim().length > 0);
  if (!valid) diagnostics.push({ origin: 'host', target: 'partRoles', reason: 'Expected arrangement, edition and revision IDs' });
  const identity = valid ? { arrangement, edition, revision } : { arrangement: '', edition: '', revision: '' };
  const request = valid && rolesFor(score) ? requestFor(score, options.accompaniment, diagnostics) : undefined;
  const result = resolvePartRoles(score, { ...identity, enabled: true, session,
    host: options.bindings, practice: options.practice, legacy: { hiddenIds, trackVolumes },
    harmonyStaffId: request?.staffId, generate: request?.generate, reference: request?.reference || request?.printReference });
  const tracks = new Map(result.tracks.map(track => [track.id, track]));
  const projected = !!result.session && (result.practicing || result.tracks.some(track =>
    track.bound || !track.audible || track.role === 'reference'));
  const reference = result.reference && request?.reference === true && result.screen.includes(request.staffId);
  const printReference = result.reference && !!request && (request.printReference ??
    (result.practicing ? options.practice?.printReferences === true : !!request.reference)) && result.print.includes(request.staffId);
  return { ...result, identity, tracks, projected, reference, printReference,
    diagnostics: [...result.diagnostics, ...diagnostics], staffId: result.harmonyStaffId };
}

export type ReaderRoles = ReturnType<typeof readerRoles>;
type Changes = ReturnType<typeof harmonyChanges>;

export function partMix(roles: ReaderRoles, parts: Part[], changes: Changes): PartMix {
  const sounds = new Map(parts.map(part => [part.id, part]));
  const tracks: PartTrack[] = Array.from(roles.tracks.values(), track => {
    const { key, id, name, role, visible, audible, print, mixer, mute, gain, bound, generated, controlled } = track;
    const { instrument, gmSoundfont } = sounds.get(id) ?? track;
    const target = 'partId' in track ? { partId: track.partId, staff: track.staff } : {};
    return { key, id, ...target, name, role, function: track.function, visible, audible, print, mixer, mute, gain,
      bound, generated, controlled, instrument, gmSoundfont };
  });
  const diagnostics = [...roles.diagnostics];
  for (const { event, diagnostic } of changes) {
    if (diagnostic) diagnostics.push({ origin: 'generation', target: event.id, reason: diagnostic });
  }
  return { ...roles.identity, tracks, diagnostics, cursor: roles.cursor, reference: roles.reference, printReference: roles.printReference };
}

export function performanceEvents(score: Score, timeline: BaseTimeline, bpm: number, semitones: number,
  changes: Changes, audio: ReadonlySet<string>, from: number) {
  const authored = playbackEventsFrom(timeline, from, bpm, semitones);
  if (!changes.length) return authored;
  const backing = backingEvents(changes, score, timeline, bpm, from).filter(event => audio.has(event.partId));
  return [...authored, ...backing].sort((a, b) => a.startSeconds - b.startSeconds);
}

export function partPlayback(identity: PartArrangement, keys: ReadonlyMap<string, string | undefined>, score: Score,
  timeline: BaseTimeline, bpm: number, semitones: number, changes: Changes): PartPlayback {
  const audio = new Set(keys.keys());
  const events = performanceEvents(score, timeline, bpm, semitones, changes, audio, 0).map(event => ({
    id: event.partId, key: keys.get(event.partId), noteId: 'noteId' in event ? String(event.noteId) : undefined,
    startSeconds: event.startSeconds, soundEndSeconds: event.soundEndSeconds, midi: event.midi, velocity: event.velocity,
  }));
  const harmony = changes.length ? harmonyVisits(changes, score, timeline, bpm).flatMap(({ change, occurrence, startSeconds }) =>
    change ? [{ id: change.event.id, occurrence, startSeconds, symbol: change.event.symbol }] : []) : [];
  return { ...identity, bpm, semitones, durationSeconds: playbackDuration(timeline, bpm), events, harmony };
}
