import { describe, expect, it } from 'vitest';
import { midiPitch, pitch } from '../score';
import { parseInterval } from '../notation/respell';
import type { AccompanimentProfile } from '../part-roles/contract';
import type { RangeLevel } from '../instrument-model';
import { pianoVoicing, referenceChord } from './piano';
import { profileFor } from './profiles';
import { selectReference } from './profile-reference';
import type { HarmonyEvent } from './source';

const move = parseInterval('');
function chord(step: string, kind: string, bass?: string, ninth = false): HarmonyEvent {
  return {
    id: 'P1-1:test', staffId: 'P1-1', position: { bar: 0, beat: '0' }, symbol: step,
    root: { step: step[0], alter: step.endsWith('b') ? -1 : 0 },
    ...(bass ? { bass: { step: bass, alter: 0 } } : {}),
    kind, degrees: ninth ? [{ value: 9, alter: 0, type: 'add' }] : [],
  };
}

function stack(event: HarmonyEvent, id: AccompanimentProfile, level: RangeLevel, previous?: number[]) {
  const profile = profileFor(id, level);
  const chosen = selectReference(referenceChord(event, move)!, profile.referenceRange, profile.maxSpan, previous);
  return chosen?.map(note => note.midi);
}

describe('instructional reference stack selection', () => {
  it('uses the first feasible inversion for beginner trumpet F7', () => {
    const event = chord('F', 'dominant');
    expect(stack(event, 'trumpet', 'beginner')).toEqual([57, 60, 63, 65]);
    expect(pianoVoicing(event, move, true)?.bass).toBe(41);
  });

  it('keeps a slash bass on the sounding track when its inversion cannot fit', () => {
    const event = chord('G', 'dominant', 'F');
    expect(stack(event, 'trumpet', 'beginner')).toEqual([55, 59, 62, 65]);
    expect(pianoVoicing(event, move, true)?.bass).toBe(41);
  });

  it('chooses a feasible root before any implicit inversion', () => {
    expect(stack(chord('C', 'major'), 'trumpet', 'beginner')).toEqual([60, 64, 67]);
  });

  it('uses the lowest bottom first, then movement over shared voices to break a register tie', () => {
    const augmented = chord('Ab', 'augmented');
    expect(stack(augmented, 'tenor-saxophone', 'beginner')).toEqual([44, 48, 52]);
    const previous = stack(chord('F', 'dominant'), 'tenor-saxophone', 'beginner');
    expect(previous).toEqual([53, 57, 60, 63]);
    expect(stack(augmented, 'tenor-saxophone', 'beginner', previous)).toEqual([56, 60, 64]);
  });

  it('honours piano LH F/C, and excludes a D above its beginner ceiling', () => {
    expect(stack(chord('F', 'major', 'C'), 'piano', 'beginner')).toEqual([48, 53, 57]);
    expect(stack(chord('G', 'major'), 'piano', 'beginner')).toEqual([50, 55, 59]);
    const d = pitch('D', 4, 0);
    const { referenceRange, maxSpan } = profileFor('piano', 'beginner');
    expect(selectReference({ tones: [d] }, referenceRange, maxSpan)?.map(note => note.midi)).toEqual([50]);
    expect(referenceRange.high).toBe(60);
  });

  it.each([['beginner', 48, 60], ['intermediate', 43, 64], ['advanced', 36, 67]] as const)(
    'keeps both inclusive LH limits at %s', (level, low, high) => {
      const { referenceRange, maxSpan } = profileFor('piano', level);
      expect(referenceRange).toEqual({ low, high });
      for (const midi of [low, high]) {
        const note = midiPitch(midi);
        const tones = [note, midiPitch(midi + 12)];
        const bottom = level === 'advanced' ? (midi === low ? 48 : 43) : (midi === low ? low : high - 12);
        expect(selectReference({ tones }, referenceRange, maxSpan)?.map(note => note.midi)).toEqual([bottom, bottom + 12]);
      }
    },
  );

  it('keeps extensions compound and rejects an oversized piano LH stack', () => {
    const event = chord('C', 'major', undefined, true);
    expect(stack(event, 'piano', 'advanced')).toBeUndefined();
    expect(pianoVoicing(event, move, true)?.chords).toEqual([60, 64, 67, 74]);
    expect(stack(chord('C', 'major', 'E', true), 'trumpet', 'advanced')).toEqual([64, 67, 74, 84]);
  });
});
