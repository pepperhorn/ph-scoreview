import type { Part, Score, ScoreDirection } from '../score';

const EPS = 1e-7;
const dynamics: Record<string, number> = { pppp: 20, ppp: 28, pp: 39, p: 52, mp: 66, mf: 82, f: 96, ff: 108, fff: 118, ffff: 124, sf: 112, sfz: 112, fz: 112, fp: 96, sforzando: 112 };

/** MusicXML <sound dynamics> is a percentage of forte, which is MIDI velocity 90. */
function directionVelocity(direction: ScoreDirection): number | undefined {
  if (direction.soundDynamics !== undefined && Number.isFinite(direction.soundDynamics)) return Math.max(1, Math.min(127, Math.round(direction.soundDynamics * .9)));
  for (const symbol of direction.symbols || []) if (dynamics[symbol] !== undefined) return dynamics[symbol];
  return undefined;
}

type DynamicPoint = { beat: number; staffId: string; voice?: string; velocity?: number; sound?: boolean; words?: string; wedge?: { type: string; number: string } };
/** The source part (not staff) a Score part came from; piano staves share dynamics. */
export function sourcePartId(score: Score, part: Part): string {
  return score.document?.identity?.staffIdToSource?.[part.id]?.partId || part.sourcePartId || part.id;
}
function dynamicPoints(score: Score, offsets: number[]): Map<string, DynamicPoint[]> {
  const groups = new Map<string, DynamicPoint[]>();
  for (const part of score.parts) {
    const list = groups.get(sourcePartId(score, part)) || [];
    groups.set(sourcePartId(score, part), list);
    for (const measure of part.measures) {
      const offset = offsets[measure.index];
      if (offset === undefined) continue;
      const directions = measure.directions || [];
      const explicit = directions.some(direction => direction.symbols?.length || direction.soundDynamics !== undefined);
      for (const direction of directions) {
        const velocity = directionVelocity(direction);
        const words = direction.text?.trim().toLowerCase();
        if (velocity !== undefined || direction.wedge || words === 'cresc.' || words === 'dim.') list.push({ words, sound: Number.isFinite(direction.soundDynamics), beat: offset + direction.start, staffId: part.id, voice: direction.voice, velocity, wedge: direction.wedge });
      }
      // Older imports only filled measure.dynamics; directions win when present.
      if (!explicit) for (const mark of measure.dynamics || []) {
        if (dynamics[mark.symbol] !== undefined) list.push({ beat: offset + mark.start, staffId: part.id, velocity: dynamics[mark.symbol] });
      }
    }
  }
  for (const list of groups.values()) list.sort((a, b) => a.beat - b.beat);
  return groups;
}

type Anchor = { beat: number; value: number; ramp?: boolean };
type Span = { start: number; end?: number; delta: number; rank: number; text: boolean; fallback?: number };

/** First point strictly after beat, allowing for divisions converted to floating-point beats. */
function after(points: { beat: number }[], beat: number) {
  let lo = 0, hi = points.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (points[mid].beat <= beat + EPS) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

function curve(points: DynamicPoint[], staff: string, voice: string, end: number) {
  const anchors: Anchor[] = [];
  const open = new Map<string, Span>();
  const spans: Span[] = [];
  const scope = (p: DynamicPoint) => (p.staffId === staff ? 4 : 0) + (p.voice ? 2 : 0);
  const rank = (p: DynamicPoint) => scope(p) + (p.sound ? 1 : 0);
  const relevant = points.filter(p => !p.voice || (p.staffId === staff && p.voice === voice));
  for (let i = 0; i < relevant.length;) {
    const beat = relevant[i].beat;
    let j = i + 1;
    while (j < relevant.length && relevant[j].beat <= beat + EPS) j++;
    const group = relevant.slice(i, j).sort((a, b) => rank(b) - rank(a));
    i = j;
    const mark = group.find(p => p.velocity !== undefined);
    if (mark) anchors.push({ beat, value: mark.velocity! });
    // Process stops before starts even if the exporter emitted directions in reverse order.
    const key = (p: DynamicPoint) => JSON.stringify([p.staffId, p.voice, p.wedge?.number]);
    const closed = new Set<string>();
    for (const p of group) if (p.wedge?.type === 'stop') {
      const old = open.get(key(p));
      if (old) old.end = beat;
      else closed.add(key(p));
      open.delete(key(p));
    }
    for (const p of group) {
      const type = p.wedge?.type;
      const text = !type && (p.words === 'cresc.' || p.words === 'dim.');
      if (!text && type !== 'crescendo' && type !== 'diminuendo') continue;
      if (!text && closed.has(key(p))) continue; // A start and its only stop coincide.
      const delta = type === 'crescendo' || (text && p.words === 'cresc.') ? 22 : -22;
      const span = { start: beat, delta, rank: scope(p), text };
      spans.push(span);
      if (!text) open.set(key(p), span);
    }
  }

  // Split at every explicit mark. A synthetic endpoint persists until another mark.
  const explicit = anchors;
  const breaks = new Map(anchors.map(a => [a.beat, a]));
  for (const span of spans) {
    const next = explicit[after(explicit, span.start)];
    span.end ??= next?.beat ?? (span.text ? span.start : Math.min(end, span.start + 4));
    if (span.end <= span.start + EPS) continue;
    for (const beat of [span.start, span.end]) if (!breaks.has(beat)) breaks.set(beat, { beat, value: NaN });
  }
  const knots = [...breaks.values()].sort((a, b) => a.beat - b.beat);
  let active: Span[] = [], cursor = 0, value = 82;
  for (const knot of knots) {
    const beat = knot.beat;
    const anchored = Number.isFinite(knot.value);
    if (anchored) value = knot.value;
    else knot.value = value;
    active = active.filter(s => s.end! > beat + EPS);
    while (cursor < spans.length && spans[cursor].start <= beat + EPS) {
      const span = spans[cursor++];
      if (span.end! > beat + EPS) active.push(span);
    }
    active.sort((a, b) => Number(a.text) - Number(b.text) || b.rank - a.rank || b.start - a.start);
    const span = active[0];
    if (!span) continue;
    const target = explicit[after(explicit, beat)];
    const marked = target && target.beat <= span.end! + EPS;
    if (span.text && (!marked || (target.value - value) * span.delta <= 0)) continue;
    // An overlapping lower-priority span can introduce a breakpoint without changing our goal.
    if (span.fallback === undefined || anchored) {
      span.fallback = Math.max(1, Math.min(127, value + span.delta));
    }
    const goal = marked ? target.value : span.fallback;
    const until = marked ? target.beat : span.end!;
    const next = knots[after(knots, beat)];
    if (!next) continue;
    knot.ramp = true;
    value += (goal - value) * (next.beat - beat) / (until - beat);
  }
  return (beat: number) => {
    const i = after(knots, beat);
    const a = knots[i - 1], b = knots[i];
    if (!a) return 82;
    return Math.round(a.ramp && b ? a.value + (b.value - a.value) * (beat - a.beat) / (b.beat - a.beat) : a.value);
  };
}

export function dynamicCurves(score: Score, offsets: number[], end: number) {
  const groups = dynamicPoints(score, offsets);
  const curves = new Map<string, Map<string, (beat: number) => number>>();
  for (const part of score.parts) {
    const points = groups.get(sourcePartId(score, part));
    if (!points?.length) continue;
    const voices = new Set(['', ...points.filter(p => p.staffId === part.id && p.voice).map(p => p.voice!)]);
    curves.set(part.id, new Map([...voices].map(voice => [voice, curve(points, part.id, voice, end)])));
  }
  return (staff: string, voice: string, beat: number) => {
    const lanes = curves.get(staff);
    return (lanes?.get(voice) ?? lanes?.get(''))?.(beat) ?? 82;
  };
}
