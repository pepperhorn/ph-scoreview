import type { CardFace, CardShape, PartArrangement, ShapeBundle, ShapeChoice } from '../../../packages/pepperscore/src/lib/part-roles/contract';

export const identity: PartArrangement;
export const source: string;
export const golden: ShapeBundle;
export const hash: (text: string) => string;
export const corpus: Record<'cTop' | 'g7Top' | 'fTop' | 'fSix' | 'cUke', CardShape>;
export function choice(chord: string, shape: CardShape | Omit<CardShape, 'shapeHash' | 'pitchHash'>, capo?: number, concertKey?: string): ShapeChoice;
export function synthetic(frets: (number | null)[], face?: CardFace): Omit<CardShape, 'shapeHash' | 'pitchHash'>;
export function bundle(options?: {
  xml?: string;
  approvedCards?: ShapeBundle['approvedCards'];
  songDefaults?: ShapeBundle['songDefaults'];
  overrides?: ShapeBundle['overrides'];
}): ShapeBundle;
