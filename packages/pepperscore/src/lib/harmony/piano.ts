import { transposeSpelled, type Interval } from '../notation/respell';
import { pitch, type Pitch } from '../score';
import type { HarmonyEvent } from './source';

// Semitones by written chord degree. Degree numbers also give each note its letter.
const qualities: Record<string, [number, number][]> = {
  major: [[3, 4], [5, 7]],
  minor: [[3, 3], [5, 7]],
  augmented: [[3, 4], [5, 8]],
  diminished: [[3, 3], [5, 6]],
  dominant: [[3, 4], [5, 7], [7, 10]],
  'major-seventh': [[3, 4], [5, 7], [7, 11]],
  'minor-seventh': [[3, 3], [5, 7], [7, 10]],
  'major-minor': [[3, 3], [5, 7], [7, 11]],
  'diminished-seventh': [[3, 3], [5, 6], [7, 9]],
  'half-diminished': [[3, 3], [5, 6], [7, 10]],
  'augmented-seventh': [[3, 4], [5, 8], [7, 10]],
  'major-sixth': [[3, 4], [5, 7], [6, 9]],
  'minor-sixth': [[3, 3], [5, 7], [6, 9]],
  'suspended-second': [[2, 2], [5, 7]],
  'suspended-fourth': [[4, 5], [5, 7]],
  power: [[5, 7]],
};
// MusicXML additions name intervals relative to the dominant chord.
const dominantDegrees = [0, 2, 4, 5, 7, 9, 10];
const validTone = (tone: HarmonyEvent['root']): tone is NonNullable<HarmonyEvent['root']> =>
  !!tone && /^[A-G]$/.test(tone.step) && Number.isSafeInteger(tone.alter);
const inRegister = (midi: number, low: number) => low + ((midi - low) % 12 + 12) % 12;

function transpose(note: Pitch, interval: Interval) {
  const { step, octave, alter } = transposeSpelled(note, interval);
  return pitch(step, octave, alter);
}

export function referenceChord(event: HarmonyEvent, move: Interval) {
  const { root, bass, kind, degrees, writtenToConcert } = event;
  const quality = Object.hasOwn(qualities, kind) ? qualities[kind] : undefined;
  if (!validTone(root) || (bass && !validTone(bass)) || !quality) return;
  const intervals = new Map([[1, 0], ...quality]);
  for (const { value, alter, type } of degrees) {
    if (!Number.isInteger(value) || value < 1 || value > 13 || !Number.isSafeInteger(alter)) return;
    const current = intervals.get(value);
    if (type === 'add' && current === undefined) intervals.set(value, dominantDegrees[(value - 1) % 7] + 12 * Math.floor((value - 1) / 7) + alter);
    else if (type === 'alter' && current !== undefined) intervals.set(value, current + alter);
    else if (type === 'subtract' && current !== undefined) intervals.delete(value);
    else return;
  }
  if (!intervals.size) return;

  const concert = writtenToConcert ? {
    chromatic: writtenToConcert.semitones,
    diatonic: writtenToConcert.diatonic ?? Math.round(writtenToConcert.semitones * 7 / 12),
  } : { chromatic: 0, diatonic: 0 };
  const sounding = (tone: typeof root) => transpose(transpose(pitch(tone.step, 4, tone.alter), concert), move);
  const concertRoot = sounding(root);
  const bottom = inRegister(concertRoot.midi, 55); // G3–F♯4 for ordinary roots in this fixture
  const chord = [...intervals].map(([degree, chromatic]) =>
    transpose(pitch(concertRoot.step, concertRoot.octave + (bottom - concertRoot.midi) / 12, concertRoot.alter),
      { diatonic: degree - 1, chromatic })).sort((a, b) => a.midi - b.midi);
  const bassTone = sounding(bass ?? root);
  return { root: concertRoot, tones: chord, bass: bass ? bassTone : undefined, bassMidi: inRegister(bassTone.midi, 36), concert,
    authoredRoot: root, authoredBass: bass };
}

export function pianoVoicing(event: HarmonyEvent, move: Interval, concertReference: boolean, allowUnspellable = false) {
  const stack = referenceChord(event, move);
  if (!stack) return;
  const { tones: chord, bass, bassMidi, concert } = stack;
  // The accompaniment still uses a fixed register, independently of any teaching range.
  if (bass) {
    const inversion = chord.findIndex(note => (note.midi - bassMidi) % 12 === 0);
    if (inversion > 0) {
      for (const note of chord.splice(0, inversion)) {
        const octaves = Math.max(1, Math.floor((chord.at(-1)!.midi - note.midi) / 12) + 1);
        chord.push(pitch(note.step, note.octave + octaves, note.alter));
      }
      const octaves = (inRegister(chord[0].midi, 55) - chord[0].midi) / 12;
      chord.forEach((note, i) => { chord[i] = pitch(note.step, note.octave + octaves, note.alter); });
    }
  }
  const reference = concertReference || !event.writtenToConcert ? chord : chord.map(note =>
    transpose(note, { chromatic: -concert.chromatic, diatonic: -concert.diatonic }));
  if (!allowUnspellable && reference.some(note => Math.abs(note.alter) > 2)) return;
  return { chords: chord.map(note => note.midi), bass: bassMidi, reference };
}
