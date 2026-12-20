import type { CardFace } from '../part-roles/contract';
import { addFraction, compareFraction, formatFraction, subFraction, fraction, ZERO, type Fraction } from '../playback/fraction';
import { generatedSegments, measureLengths, roadmapSlices } from '../playback/roadmap';
import type { BaseTimeline } from '../playback/timeline';
import type { Score } from '../score';
import type { cardPlayback } from './backing';

export type ChordsTab = {
  melodyId: string;
  lines: number;
  measures: { layer: string; groups: { id: string; lines: string[]; spacerSize: number }[]; minWidth: number }[];
};

export const CHORD_MARKER_SIZE = 44;
export const CHORD_FALLBACK_SIZE = 26;
// Two non-breaking spaces at 100% in Verovio. Changing their font size reserves sub-unit widths.
const SPACER_WIDTH = 70.8;
const MARKER_EM = 31.2;
const GROUP_GAP = 18;
export const CHORDS_LABEL_WIDTH = 128;
export const widestChordsBar = (tab: ChordsTab) => tab.measures.reduce((width, bar) => Math.max(width, bar.minWidth), 0);

function passMarker(passes: number[]): string {
  const runs: number[][] = [];
  for (const pass of passes) {
    const run = runs.at(-1);
    if (run && run.at(-1)! + 1 === pass) run.push(pass);
    else runs.push([pass]);
  }
  return runs.map(run => run.length >= 3 ? `${run[0]}–${run.at(-1)}` : run.join(', ')).join(', ') + '×';
}

function markerWidth(line: string): number {
  const em = Array.from(line, char => char === ' ' || char === ',' ? .29 : char === '1' || char === 'i' || char === 'l' ? .40 : char === '–' || char === '×' ? .66 : .68);
  const size = line === 'piano' || line === 'silent' ? CHORD_FALLBACK_SIZE / CHORD_MARKER_SIZE : 1;
  return MARKER_EM * size * (em.reduce((width, advance) => width + advance, 0) + .05);
}

/** Combined ink allowance at the two ends of a printed system. */
export function widestChordsMarker(tab: ChordsTab): number {
  return tab.measures.reduce((width, { groups }) => groups.reduce((max, { lines }) =>
    Math.max(max, ...lines.map(markerWidth)), width), 0);
}

type Resolution = ReturnType<typeof cardPlayback>;
type Fingering = { frets: readonly (readonly [string: number, fret: number])[]; piano: boolean };
type Place = { beat: Fraction; passes: Fingering[] };

const silent: Fingering = { frets: [], piano: false };

function fingering(resolved: ReturnType<Resolution['resolved']['get']>): Fingering {
  const card = resolved?.card;
  if (!card) return silent;
  if ('reason' in card) return { frets: [], piano: !!resolved?.notes.length };
  return { frets: card.shape.strings.flatMap(({ string, fret }) => fret === null ? [] : [[string, fret] as const]), piano: false };
}

/** Collect every performed pass through each change point, including a pass that carried a chord into it. */
function performedPlaces(score: Score, timeline: BaseTimeline, { visits, resolved }: Resolution) {
  const lengths = measureLengths(score);
  const slices = roadmapSlices(generatedSegments(timeline.roadmap), lengths);
  const changesByVisit = new Map<string, { beat: Fraction; shape: Fingering }[]>();
  const places = lengths.map(() => new Map<string, Place>());
  for (const [index, visit] of visits.entries()) {
    if (visit.startSeconds === visits[index + 1]?.startSeconds) continue;
    const key = visit.bar + ':' + visit.occurrence;
    const changes = changesByVisit.get(key) ?? [];
    changes.push({ beat: visit.beat, shape: fingering(resolved.get(visit)) });
    changesByVisit.set(key, changes);
    places[visit.bar].set(formatFraction(visit.beat), { beat: visit.beat, passes: [] });
  }
  const measures = places.map(bar => [...bar.values()].sort((a, b) => compareFraction(a.beat, b.beat)));
  let carried = silent;
  const nextByVisit = new Map<string, number>();
  for (const { measureIndex, occurrence, from, to } of slices) {
    const key = measureIndex + ':' + occurrence;
    const changes = changesByVisit.get(key) ?? [];
    let next = nextByVisit.get(key) ?? 0;
    for (const place of measures[measureIndex]) {
      if (compareFraction(place.beat, from) < 0) continue;
      if (compareFraction(place.beat, to) >= 0) break;
      while (next < changes.length && compareFraction(changes[next].beat, place.beat) <= 0) carried = changes[next++].shape;
      place.passes.push(carried);
    }
    nextByVisit.set(key, next);
  }
  return { measures, lengths };
}

/** MEI duration in quarter beats. Hidden tuplets keep off-grid harmony anchors exact. */
function timed(duration: Fraction, event: (dur: string) => string): string {
  const { n, d } = duration;
  const dur = 4 * d / n;
  return Number.isInteger(dur) && dur >= 1 && dur <= 256 && (dur & (dur - 1)) === 0
    ? event(String(dur))
    : `<tuplet num="${d}" numbase="${n}" num.visible="false" bracket.visible="false">${event('4')}</tuplet>`;
}

function tabMeasure(places: Place[], length: Fraction, bar: number): ChordsTab['measures'][number] {
  const parts: string[] = [];
  const groups: ChordsTab['measures'][number]['groups'] = [];
  let cursor = ZERO;
  const space = (duration: Fraction, id = '') => timed(duration, dur => `<space${id} dur="${dur}"/>`);
  for (const [index, { beat, passes }] of places.entries()) {
    const variants = new Map<string, { shape: Fingering; passes: number[] }>();
    for (const [pass, shape] of passes.entries()) {
      const key = JSON.stringify(shape);
      const variant = variants.get(key) ?? { shape, passes: [] };
      variant.passes.push(pass + 1);
      variants.set(key, variant);
    }
    if (variants.size <= 1 && !passes[0]?.frets.length) continue;
    const gap = subFraction(beat, cursor);
    if (gap.n > 0) parts.push(space(gap));
    const available = subFraction(places[index + 1]?.beat ?? length, beat);
    // The first group sits at the written change. Display the alternatives beside it within this interval.
    const maximum = fraction(variants.size);
    const span = compareFraction(available, maximum) > 0 ? maximum : available;
    const duration = fraction(span.n, span.d * variants.size);
    const twoLinePair = variants.size === 2 && [...variants.values()].some(({ shape }) => !shape.frets.length);
    for (const [variantIndex, { shape, passes: passNumbers }] of [...variants.values()].entries()) {
      const id = `ps-chords-tab-${bar}-${index}-${variantIndex}`;
      const xmlId = ` xml:id="${id}"`;
      const notes = shape.frets.map(([course, fret]) => `<note tab.course="${course}" tab.fret="${fret}"/>`).join('');
      // Give the wider two-line marker room beside the first anchor inside the written interval.
      const step = twoLinePair ? fraction(span.n * (variantIndex ? 3 : 5), span.d * 8) : duration;
      parts.push(notes ? timed(step, dur => `<tabGrp${xmlId} dur="${dur}">${notes}</tabGrp>`)
        : space(step, xmlId));
      const lines: string[] = [];
      if (variants.size > 1) {
        lines.push(passMarker(passNumbers));
        if (shape.piano) lines.push('piano');
        else if (!notes) lines.push('silent');
      }
      const fretWidth = Math.max(0, ...shape.frets.map(([, fret]) => String(fret).length * 24));
      const width = Math.max(fretWidth, ...lines.map(markerWidth)) + GROUP_GAP;
      // Verovio adds a gap between harmonies of one engraving unit (18 layout units).
      const spacerSize = Math.ceil((width - GROUP_GAP) * 100 / SPACER_WIDTH);
      groups.push({ id, lines, spacerSize });
    }
    cursor = addFraction(beat, span);
  }
  if (!parts.length) return { layer: '<mSpace/>', groups, minWidth: 0 };
  const remaining = subFraction(length, cursor);
  if (remaining.n > 0) parts.push(space(remaining));
  const minWidth = groups.reduce((width, group) => width + group.spacerSize * SPACER_WIDTH / 100 + GROUP_GAP, 0);
  return { layer: parts.join(''), groups, minWidth };
}

export function chordTabFor(score: Score, timeline: BaseTimeline, cards: Resolution, face: CardFace, melodyId: string): ChordsTab {
  const { measures, lengths } = performedPlaces(score, timeline, cards);
  return { melodyId, lines: face === 'ukulele' ? 4 : 6, measures: measures.map((places, bar) => tabMeasure(places, lengths[bar], bar)) };
}
