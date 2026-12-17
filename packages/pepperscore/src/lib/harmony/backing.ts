import { createContext } from 'react';
import { midiPitch, pitch, type Part, type Score, type ScoreNote } from '../score';
import { referenceLayer } from '../notation/document';
import { fractionValue, parseFraction } from '../playback/fraction';
import { playbackScale, type BaseTimeline, type PerformanceEvent } from '../playback/timeline';
import { harmonyFor, type HarmonyEvent } from './source';

export const HarmonyContext = createContext<{
  staffId: string; reference: boolean; muteMelody?: boolean; muteChords?: boolean; muteBass?: boolean;
} | null>(null);

export const CHORDS = 'backing:chords', BASS = 'backing:bass';
export type SoundPart = Pick<Part, 'id' | 'instrument' | 'gmSoundfont'> & { held?: boolean };
export const backingParts: SoundPart[] = [
  { id: CHORDS, instrument: 'piano', gmSoundfont: 'acoustic_grand_piano', held: true },
  { id: BASS, instrument: 'double-bass', gmSoundfont: 'acoustic_bass', held: true },
];

// Initial concert-treble register. Unsupported changes end the previous hold.
function voicing({ root, kind, bass, degrees }: HarmonyEvent) {
  if (!root || !/^[A-G]$/.test(root.step) || root.alter || bass || degrees.length) return;
  const intervals = kind === 'major' ? [0, 4, 7] : kind === 'dominant' ? [0, 4, 7, 10] : undefined;
  if (!intervals) return;
  const low = pitch(root.step, 2).midi;
  const bottom = low + (low >= 43 ? 12 : 24);
  return { chords: intervals.map(interval => bottom + interval), bass: low };
}

export function harmonyChanges(score: Score, staffId: string) {
  const changes = harmonyFor(score).filter(event => event.staffId === staffId).flatMap(event => {
    const beat = parseFraction(event.position.beat);
    return beat ? [{ bar: event.position.bar, beat: fractionValue(beat), notes: voicing(event) }] : [];
  });
  return changes.sort((a, b) => a.bar - b.bar || a.beat - b.beat);
}
type Changes = ReturnType<typeof harmonyChanges>;

/** One visual stack per change. No synthetic part or note enters the source score. */
export function referenceLayers(part: Part, changes: Changes) {
  const measures = part.measures.map(({ beats }) => ({ beats, notes: new Array<ScoreNote>() }));
  let previous: string | undefined;
  for (const { bar, beat, notes } of changes) {
    const key = notes?.chords.join();
    if (key === previous) continue;
    previous = key;
    const measure = measures[bar];
    if (!notes || !measure || beat < 0 || beat >= measure.beats) continue;
    const last = measure.notes.at(-1);
    if (last) last.duration = Math.min(last.duration, beat - last.start);
    measure.notes.push({
      id: `reference-${bar}-${measure.notes.length}`, start: beat, duration: Math.min(1, measure.beats - beat),
      pitches: notes.chords.map(midiPitch),
    });
  }
  return measures.map(measure => referenceLayer(measure.notes, measure.beats));
}

type Attack = Pick<PerformanceEvent, 'partId' | 'midi' | 'velocity' | 'startSeconds' | 'soundEndSeconds'>;

/** Interpolate only between adjacent tempo boundaries of the same measure visit. */
export function backingEvents(changes: Changes, timeline: BaseTimeline, bpm: number, from: number): Attack[] {
  const byBar = Map.groupBy(changes, change => change.bar);
  const scale = playbackScale(timeline, bpm);
  const events: Attack[] = [];
  let held: Attack[] = [];
  const { positions } = timeline;
  for (let i = 1; i < positions.length; i++) {
    const a = positions[i - 1], b = positions[i];
    if (a.measureIndex !== b.measureIndex || a.occurrence !== b.occurrence) continue;
    for (const { beat, notes } of byBar.get(a.measureIndex) ?? []) {
      if (beat < a.measureBeat || beat >= b.measureBeat) continue;
      const midis = notes ? [...notes.chords, notes.bass] : [];
      if (held.length === midis.length && held.every((attack, index) => attack.midi === midis[index])) continue;
      const ratio = (beat - a.measureBeat) / (b.measureBeat - a.measureBeat);
      const startSeconds = (a.seconds + ratio * (b.seconds - a.seconds)) * scale;
      for (const attack of held) attack.soundEndSeconds = startSeconds;
      held = midis.map((midi, index) => ({
        partId: index === midis.length - 1 ? BASS : CHORDS, midi, velocity: 82,
        startSeconds: Math.max(startSeconds, from), soundEndSeconds: timeline.pieceEnd * scale,
      }));
      events.push(...held);
    }
  }
  return events.filter(event => event.soundEndSeconds > event.startSeconds);
}
