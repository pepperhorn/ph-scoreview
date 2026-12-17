import type { Score } from '../score';
import type { RoadmapPos } from '../playback/roadmap';

type Tone = { step: string; alter: number };
/** Authored changes in written order, including repeated symbols and explicit no-chord marks. */
export type HarmonyEvent = {
  id: string; staffId: string; position: RoadmapPos; symbol: string; kind: string;
  root?: Tone; bass?: Tone;
  degrees: { value: number; alter: number; type: string }[];
};

// Reader views copy the score but retain the source document, including while its timeline loads.
const sources = new WeakMap<object, HarmonyEvent[]>();
export function registerHarmony(document: object, events: HarmonyEvent[]) {
  if (events.length) sources.set(document, events);
}
export function harmonyFor(score: Score): readonly HarmonyEvent[] {
  return sources.get(score.document ?? score) ?? [];
}
