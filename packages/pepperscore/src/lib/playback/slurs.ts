import type { ScoreNote } from '../score';
import type { PerformanceEvent } from './timeline';

type Visit = { note: ScoreNote; event?: PerformanceEvent; beat: number };

/** Match complete numbered slurs within each linear visit, before pedal or BPM scaling. */
export class Slurs {
  private lanes = new Map<string, Visit[]>();
  readonly limits = new Map<string, number>();

  visit(part: string, note: ScoreNote, beat: number, event?: PerformanceEvent) {
    const key = JSON.stringify([part, note.voice || '1']);
    let lane = this.lanes.get(key);
    if (!lane) this.lanes.set(key, lane = []);
    lane.push({ note, beat, event });
  }

  flush() {
    for (const lane of this.lanes.values()) {
      lane.sort((a, b) => a.beat - b.beat);
      const starts = new Map<string, number>();
      for (let i = 0; i < lane.length; i++) {
        const { note } = lane[i];
        if (note.rest || (i && lane[i - 1].beat + lane[i - 1].note.duration < lane[i].beat - 1e-7)) starts.clear();
        for (const id of note.slurStop || []) {
          const start = starts.get(id);
          starts.delete(id);
          if (start === undefined) continue;
          for (let j = start; j < i; j++) {
            const a = lane[j], b = lane[j + 1];
            const from = a.event, to = b.event;
            if (!from || !to || from.midi === to.midi || a.note.grace || b.note.grace) continue;
            if (a.note.pitches.length !== 1 || b.note.pitches.length !== 1) continue;
            if (lane[j - 1]?.beat === a.beat || lane[j + 2]?.beat === b.beat) continue;
            if (Math.abs(from.endSeconds - to.startSeconds) > 1e-7 || Math.abs(a.beat + a.note.duration - b.beat) > 1e-7) continue;
            const outgoing = from.visualSegments.at(-1)!, incoming = to.visualSegments[0];
            this.limits.set(from.id, .1 * Math.min(outgoing.endSeconds - outgoing.startSeconds, incoming.endSeconds - incoming.startSeconds));
          }
        }
        for (const id of note.slurStart || []) starts.set(id, i);
      }
    }
    this.lanes.clear();
  }
}

/** Bound each join by the next attack on that string, including other visible voices. */
export function limitReattacks(events: PerformanceEvent[], sources: string[], limits: Map<string, number>) {
  if (!limits.size) return limits;
  const result = new Map<string, number>(), next = new Map<string, number>();
  for (let i = events.length - 1; i >= 0; i--) {
    const event = events[i], key = JSON.stringify([sources[i], event.midi]);
    const limit = limits.get(event.id);
    if (limit) {
      const duration = Math.min(limit, (next.get(key) ?? Infinity) - event.endSeconds);
      if (duration > 0) result.set(event.id, duration);
    }
    next.set(key, event.startSeconds);
  }
  return result;
}
