import type { CardFace } from '../part-roles/contract';
import { addFraction, compareFraction, formatFraction, subFraction, fraction, ZERO, type Fraction } from '../playback/fraction';
import { generatedSegments, measureLengths, roadmapSlices } from '../playback/roadmap';
import type { BaseTimeline } from '../playback/timeline';
import type { Score } from '../score';
import type { cardPlayback } from './backing';

export type ChordsTab = {
  melodyId: string;
  lines: number;
  measures: { layer: string; labels: { id: string; lines: string[] }[] }[];
};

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
  const labels: ChordsTab['measures'][number]['labels'] = [];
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
    const rhythm = variants.size === 1 ? '<tabDurSym/>' : '';
    for (const [variantIndex, { shape, passes: passNumbers }] of [...variants.values()].entries()) {
      const id = `ps-chords-tab-${bar}-${index}-${variantIndex}`;
      const xmlId = ` xml:id="${id}"`;
      const notes = shape.frets.map(([course, fret]) => `<note tab.course="${course}" tab.fret="${fret}"/>`).join('');
      parts.push(notes ? timed(duration, dur => `<tabGrp${xmlId} dur="${dur}">${rhythm}${notes}</tabGrp>`)
        : space(duration, xmlId));
      if (variants.size > 1) {
        const lines = passNumbers.length === 1 ? ['Pass ' + passNumbers[0]] : ['Passes'];
        if (passNumbers.length > 1) {
          for (let i = 0; i < passNumbers.length; i += 3) lines.push(passNumbers.slice(i, i + 3).join(', '));
        }
        if (shape.piano) lines.push('(piano)');
        else if (!notes) lines.push('(silent)');
        labels.push({ id, lines });
      }
    }
    cursor = addFraction(beat, span);
  }
  if (!parts.length) return { layer: '<mSpace/>', labels };
  const remaining = subFraction(length, cursor);
  if (remaining.n > 0) parts.push(space(remaining));
  return { layer: parts.join(''), labels };
}

export function chordTabFor(score: Score, timeline: BaseTimeline, cards: Resolution, face: CardFace, melodyId: string): ChordsTab {
  const { measures, lengths } = performedPlaces(score, timeline, cards);
  return { melodyId, lines: face === 'ukulele' ? 4 : 6, measures: measures.map((places, bar) => tabMeasure(places, lengths[bar], bar)) };
}
