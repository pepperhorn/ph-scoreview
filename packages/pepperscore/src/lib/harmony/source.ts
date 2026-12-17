import type { Score } from '../score';
import { measureLengths, type RoadmapPos } from '../playback/roadmap';
import { addFraction, compareFraction, formatFraction, parseFraction, subFraction, ZERO } from '../playback/fraction';

type Tone = { step: string; alter: number };
/** Authored changes in written order, including repeated symbols and explicit no-chord marks. */
export type HarmonyEvent = {
  id: string; staffId: string; position: RoadmapPos; symbol: string; kind: string;
  root?: Tone; bass?: Tone;
  writtenToConcert?: { semitones: number; diatonic?: number };
  degrees: { value: number; alter: number; type: string }[];
};

/** Offsets are signed and may cross pickups, empty bars or meter changes. */
export function normalizeHarmony(score: Score, events: HarmonyEvent[]): HarmonyEvent[] {
  if (!events.length) return events;
  const lengths = measureLengths(score);
  return events.flatMap(event => {
    let { bar } = event.position;
    let beat = parseFraction(event.position.beat);
    if (!beat) return [];
    while (bar > 0 && compareFraction(beat, ZERO) < 0) beat = addFraction(beat, lengths[--bar]);
    while (bar < lengths.length && compareFraction(beat, lengths[bar]) >= 0) beat = subFraction(beat, lengths[bar++]);
    if (bar >= lengths.length || compareFraction(beat, ZERO) < 0) return [];
    return [{ ...event, position: { bar, beat: formatFraction(beat) } }];
  });
}

// Reader views copy the score but retain the source document, including while its timeline loads.
const sources = new WeakMap<object, HarmonyEvent[]>();
export function registerHarmony(document: object, events: HarmonyEvent[]) {
  if (events.length) sources.set(document, events);
}
export function harmonyFor(score: Score): readonly HarmonyEvent[] {
  return sources.get(score.document ?? score) ?? [];
}
