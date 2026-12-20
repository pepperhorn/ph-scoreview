import { pitch, type Pitch } from '../score';

type Range = { low: number; high: number };
type Stack = { tones: Pitch[]; bass?: Pitch };
const octave = (note: Pitch, shift: number) => pitch(note.step, note.octave + shift, note.alter);

export function selectReference({ tones, bass }: Stack, { low, high }: Range, maxSpan: number, previous?: number[]): Pitch[] | undefined {
  const midpoint = (low + high) / 2;
  const placement = (stack: Pitch[]) => {
    const bottom = stack[0].midi;
    const top = stack.at(-1)!.midi;
    if (top - bottom > maxSpan) return;
    const mean = stack.reduce((sum, note) => sum + note.midi, 0) / stack.length;
    const candidates = [];
    for (let shift = Math.ceil((low - bottom) / 12); top + shift * 12 <= high; shift++) {
      const distance = Math.abs(mean + shift * 12 - midpoint);
      const movement = previous?.slice(0, stack.length).reduce((sum, midi, index) =>
        sum + Math.abs(midi - stack[index].midi - shift * 12), 0) ?? 0;
      candidates.push({ shift, distance, movement });
    }
    candidates.sort((a, b) => a.distance - b.distance || a.movement - b.movement || a.shift - b.shift);
    const best = candidates[0];
    return best && stack.map(note => octave(note, best.shift));
  };

  let first: Pitch[] | undefined;
  const preferBass = bass && tones.some(note => (note.midi - bass.midi) % 12 === 0);
  const stack = [...tones];
  for (let inversion = 0; inversion < tones.length; inversion++) {
    const candidate = placement(stack);
    if (candidate) {
      if (!preferBass || (candidate[0].midi - bass.midi) % 12 === 0) return candidate;
      first ??= candidate;
    }
    if (inversion + 1 < tones.length) {
      const lowest = stack.shift()!;
      const shift = Math.floor((stack.at(-1)!.midi - lowest.midi) / 12) + 1;
      stack.push(octave(lowest, shift));
    }
  }
  return first;
}
