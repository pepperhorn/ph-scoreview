import { intervalFifths, transposeSpelled, viewKey } from '../notation/respell';
import { compareFraction, parseFraction } from '../playback/fraction';
import type { RoadmapPos } from '../playback/roadmap';
import type { Transposition } from '../score';
import type { KeyMode } from '../spelling';
import type { HarmonyEvent } from './source';

export type TimedHarmonyAttribute = {
  position: RoadmapPos;
  staff?: number;
  key?: { fifths: number; mode: KeyMode };
  interval?: Transposition;
};

const qualities: Readonly<Record<string, string>> = {
  major: '', minor: 'm', augmented: 'aug', diminished: 'dim', dominant: '7',
  'major-seventh': 'maj7', 'minor-seventh': 'm7', 'major-minor': 'm(maj7)',
  'diminished-seventh': 'dim7', 'half-diminished': 'm7b5', 'augmented-seventh': 'aug7',
  'major-sixth': '6', 'minor-sixth': 'm6', 'suspended-second': 'sus2', 'suspended-fourth': 'sus4', power: '5',
};
const accidentals = (alter: number) => alter < 0 ? 'b'.repeat(-alter) : '#'.repeat(alter);

const sourceInterval = (interval?: Transposition) => {
  const chromatic = interval?.semitones ?? 0;
  return { chromatic, diatonic: interval?.diatonic ?? Math.round(chromatic * 7 / 12) };
};
const comparePosition = (a: RoadmapPos, b: RoadmapPos) =>
  a.bar - b.bar || compareFraction(parseFraction(a.beat)!, parseFraction(b.beat)!);

/** Advance through the bound staff's attributes in the same order as the normalized events. */
export function cardKeys(attributes: readonly TimedHarmonyAttribute[], staff: number, semitones: number, flip: boolean,
  spellingIntervals?: ReadonlyMap<string, Transposition>) {
  const changes = attributes.filter(item => item.staff === undefined || item.staff === staff)
    .sort((a, b) => comparePosition(a.position, b.position));
  const shift = semitones % 12 === 0 ? 0 : semitones;
  let index = 0;
  let key: NonNullable<TimedHarmonyAttribute['key']> = { fifths: 0, mode: 'major' };
  let partInterval: Transposition | undefined, staffInterval: Transposition | undefined;
  return (event: HarmonyEvent) => {
    const { root, bass, kind, degrees } = event;
    while (index < changes.length && comparePosition(changes[index].position, event.position) <= 0) {
      const change = changes[index++];
      if (change.key) key = change.key;
      if (change.interval) {
        if (change.staff === undefined) partInterval = change.interval;
        else staffInterval = change.interval;
      }
    }
    if (!root || !Object.hasOwn(qualities, kind)) return;
    const validTone = ({ step, alter }: typeof root) => /^[A-G]$/.test(step) && Number.isSafeInteger(alter);
    if (!validTone(root) || (bass && !validTone(bass))
      || degrees.some(({ type, value, alter }) => !['add', 'alter', 'subtract'].includes(type)
        || !Number.isSafeInteger(value) || value <= 0 || !Number.isSafeInteger(alter))) return;
    const concertFifths = key.fifths + intervalFifths(sourceInterval(staffInterval ?? partInterval));
    if (!Number.isSafeInteger(concertFifths)) return;
    const target = viewKey(concertFifths, shift, key.mode, { profile: 'neutral', moved: shift !== 0 }, flip);
    // Invert intervalFifths using the unfolded concert signature, so Bbb → A has a descending letter step.
    const move = { diatonic: (7 * shift - (target.fifths - concertFifths)) / 12, chromatic: shift };
    const name = (tone: typeof root) => {
      const concert = transposeSpelled({ ...tone, octave: 4 }, sourceInterval(event.writtenToConcert ?? spellingIntervals?.get(event.id)));
      const result = transposeSpelled(concert, move);
      return result.step + accidentals(result.alter);
    };
    const alterations = [...degrees].sort((a, b) => a.value - b.value || (a.type < b.type ? -1 : a.type > b.type ? 1 : 0))
      .map(({ value, type, alter }) => `(${type}${accidentals(alter)}${value})`).join('');
    return {
      chord: name(root) + qualities[kind] + alterations + (bass ? '/' + name(bass) : ''),
      concertKey: target.tonic + (key.mode === 'minor' ? 'm' : ''),
    };
  };
}
