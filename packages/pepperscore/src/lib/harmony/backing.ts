import { createContext } from 'react';
import type { Part, Score, ScoreNote } from '../score';
import { referenceLayer } from '../notation/document';
import { parseInterval } from '../notation/respell';
import { transposeInterval } from '../spelling';
import { referencePlan, type ScorePitchView } from '../transpose';
import { compareFraction, fractionValue, parseFraction } from '../playback/fraction';
import { generatedSegments, measureLengths, roadmapSlices } from '../playback/roadmap';
import { playbackScale, type BaseTimeline, type PerformanceEvent, type PlaybackPosition } from '../playback/timeline';
import { pianoVoicing } from './piano';
import { harmonyFor } from './source';

export const HarmonyContext = createContext<{
  staffId: string; reference: boolean; muteMelody?: boolean; muteChords?: boolean; muteBass?: boolean;
} | null>(null);

export const CHORDS = 'backing:chords', BASS = 'backing:bass';
export type SoundPart = Pick<Part, 'id' | 'instrument' | 'gmSoundfont'> & { held?: boolean };
export const backingParts: SoundPart[] = [
  { id: CHORDS, instrument: 'piano', gmSoundfont: 'acoustic_grand_piano', held: true },
  { id: BASS, instrument: 'double-bass', gmSoundfont: 'acoustic_bass', held: true },
];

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
    return [{ event, bar: event.position.bar, beat, notes, diagnostic }];
  });
  return changes.sort((a, b) => a.bar - b.bar || compareFraction(a.beat, b.beat));
}
type Change = ReturnType<typeof harmonyChanges>[number];

/** One visual stack per change. No synthetic part or note enters the source score. */
export function referenceLayers(part: Part, changes: Change[]) {
  const measures = part.measures.map(({ beats }) => ({ beats, notes: new Array<ScoreNote>() }));
  let previous: string | undefined;
  for (const [i, { bar, beat, notes }] of changes.entries()) {
    const next = changes[i + 1];
    if (next?.bar === bar && compareFraction(next.beat, beat) === 0) continue;
    const key = notes?.reference.map(note => [note.step, note.octave, note.alter].join('/')).join();
    if (key === previous) continue;
    previous = key;
    const measure = measures[bar];
    const start = fractionValue(beat);
    if (!notes || !measure || start >= measure.beats) continue;
    const last = measure.notes.at(-1);
    if (last) last.duration = Math.min(last.duration, start - last.start);
    measure.notes.push({
      id: `reference-${bar}-${measure.notes.length}`, start, duration: Math.min(1, measure.beats - start),
      pitches: notes.reference.map(note => ({ ...note, accidental: note.alter < 0 ? 'flat' : note.alter > 0 ? 'sharp' : undefined })),
    });
  }
  return measures.map(measure => referenceLayer(measure.notes, measure.beats));
}

type Attack = Pick<PerformanceEvent, 'partId' | 'midi' | 'velocity' | 'startSeconds' | 'soundEndSeconds'>;
type Visit = { change: Change | undefined; occurrence: number; startSeconds: number; jump: boolean };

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
  let previous: ReturnType<typeof roadmapSlices>[number] | undefined;
  for (const slice of roadmapSlices(generatedSegments(timeline.roadmap), measureLengths(score))) {
    const { measureIndex, occurrence, from, to } = slice;
    const points = byVisit.get(`${measureIndex}:${occurrence}`)!;
    const bar = byBar.get(measureIndex) ?? [];
    const atEntry = bar.some(change => compareFraction(change.beat, from) === 0);
    if (!slice.linearIn) {
      if (!previous || measureIndex < previous.measureIndex
        || (measureIndex === previous.measureIndex && compareFraction(from, previous.to) < 0)) {
        // Restore the written state at a backward entry. A forward ending skip keeps
        // the last performed state, so it cannot inherit a skipped ending's chord.
        current = changes.findLast(change => change.bar < measureIndex
          || (change.bar === measureIndex && compareFraction(change.beat, from) < 0));
      }
      if (!atEntry) visits.push({ change: current, occurrence, startSeconds: points[0].seconds * scale, jump: true });
    }
    for (const change of bar) {
      if (compareFraction(change.beat, from) < 0 || compareFraction(change.beat, to) >= 0) continue;
      current = change;
      const startSeconds = timeAt(points, fractionValue(change.beat)) * scale;
      visits.push({ change, occurrence, startSeconds, jump: !slice.linearIn && atEntry && compareFraction(change.beat, from) === 0 });
    }
    previous = slice;
  }
  return visits;
}

export function backingEvents(changes: Change[], score: Score, timeline: BaseTimeline, bpm: number, from: number): Attack[] {
  const end = timeline.pieceEnd * playbackScale(timeline, bpm);
  const events: Attack[] = [];
  const held = new Map<string, Attack[]>();
  const visits = harmonyVisits(changes, score, timeline, bpm);
  for (const [i, { change, startSeconds, jump }] of visits.entries()) {
    if (visits[i + 1]?.startSeconds === startSeconds) continue;
    const notes = change?.notes;
    for (const [partId, midis] of [[CHORDS, notes?.chords ?? []], [BASS, notes ? [notes.bass] : []]] as const) {
      const previous = held.get(partId) ?? [];
      if (!jump && previous.length === midis.length && previous.every((attack, i) => attack.midi === midis[i])) continue;
      for (const attack of previous) attack.soundEndSeconds = startSeconds;
      const attacks = midis.map(midi => ({
        partId, midi, velocity: 82, startSeconds: Math.max(startSeconds, from), soundEndSeconds: end,
      }));
      held.set(partId, attacks);
      events.push(...attacks);
    }
  }
  return events.filter(event => event.soundEndSeconds - event.startSeconds > 1e-8);
}
