import { INSTRUMENTS, LEVELS, type InstrumentInfo, type RangeLevel, type SwitchInstrumentId } from '../instrument-model';
import type { AccompanimentProfile } from '../part-roles/contract';
import type { TabInstrument } from '../tab/string-instruments';

const TAB = {
  piano: 'none', guitar: 'guitar', bassguitar: 'bass4', ukulele: 'ukulele-soprano',
  violin: 'violin', cello: 'cello', flute: 'none', clarinet: 'none',
  'alto-saxophone': 'none', 'tenor-saxophone': 'none', trumpet: 'none', trombone: 'none',
} satisfies Record<AccompanimentProfile, TabInstrument | 'none'>;

export const isProfile = (value: unknown): value is AccompanimentProfile =>
  typeof value === 'string' && Object.hasOwn(TAB, value);
export const isRangeLevel = (value: unknown): value is RangeLevel =>
  LEVELS.some(level => level === value);

export const UKULELE = {
  clef: 'treble', transposition: { semitones: 0, diatonic: 0 },
  ranges: { beginner: { low: 60, high: 72 }, intermediate: { low: 60, high: 76 }, advanced: { low: 60, high: 81 } },
} as const;
const leftHand = {
  beginner: { low: 48, high: 60 }, intermediate: { low: 43, high: 64 }, advanced: { low: 36, high: 67 },
};
type PitchedModel = Pick<InstrumentInfo, 'clef' | 'transposition'> & { ranges: NonNullable<InstrumentInfo['ranges']> };

export function profileFor(id: AccompanimentProfile | SwitchInstrumentId, level: RangeLevel) {
  const model: PitchedModel = id === 'ukulele' ? UKULELE : {
    ...INSTRUMENTS[id], ranges: INSTRUMENTS[id].ranges!,
  };
  return {
    ...model,
    melodyRange: model.ranges[level],
    referenceRange: id === 'piano' ? leftHand[level] : model.ranges[level],
    referenceClef: id === 'piano' ? 'bass' as const : model.clef,
    maxSpan: id === 'piano' ? 12 : Infinity,
    tab: isProfile(id) ? TAB[id] : undefined,
  };
}
