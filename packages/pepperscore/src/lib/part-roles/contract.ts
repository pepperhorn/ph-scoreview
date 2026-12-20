import type { InstrumentId, RangeLevel } from '../instrument-model';
import type { Backing, Diagnostic, RoleRule } from './rules';

export type PartRoleRule = RoleRule;
export type PartRoleDiagnostic = Diagnostic;
export type PartRoleBindings = {
  version: 1;
  parts?: Record<string, PartRoleRule & { staves?: Record<string, PartRoleRule> }>;
  generated?: { [F in Backing]?: PartRoleRule & { role: 'accompaniment'; function: F; visible?: F extends 'chords' ? boolean : false; print?: F extends 'chords' ? boolean : false } };
};
export type PartPractice = {
  targets: readonly { partId: string; staff?: number }[];
  printReferences?: boolean;
};
export type AccompanimentProfile =
  | 'piano' | 'guitar' | 'bassguitar' | 'ukulele' | 'violin' | 'cello'
  | 'flute' | 'clarinet' | 'alto-saxophone' | 'tenor-saxophone' | 'trumpet' | 'trombone';
export type CardFace = 'guitar-top3' | 'guitar' | 'ukulele';
type Digit = 1 | 2 | 3 | 4;
export type CardShape = {
  cardId: string;
  cardRevision: string;
  face: CardFace;
  cardSymbol: string;
  shapeHash: string;
  pitchHash: string;
  baseFret: number;
  strings: readonly { string: number; openMidi: number; fret: number | null; finger?: Digit }[];
  barres: readonly { fromString: number; toString: number; fret: number; finger: Digit }[];
};
export type ShapeChoice = {
  chord: string;
  concertKey: string;
  capo: number;
  shape: CardShape;
};
export type ShapeBundle = PartArrangement & {
  version: 1;
  songId: string;
  sourceHash: string;
  generatorHash: string;
  cardIndexHash: string;
  overridesHash: string;
  libraryVersion: string;
  overrides: readonly (ShapeChoice & { eventId: string; occurrence: number })[];
  songDefaults: readonly ShapeChoice[];
  approvedCards: readonly ShapeChoice[];
};
export type Accompaniment = {
  /** Reader ID of the authored melody carrying harmony, from onReady. */
  staffId: string;
  generate?: readonly Backing[];
  reference?: boolean;
  printReference?: boolean;
  profile?: AccompanimentProfile;
  rangeLevel?: RangeLevel;
  chordVoice?: 'piano' | CardFace;
  shapes?: ShapeBundle;
};
export type PartArrangement = { arrangement: string; edition: string; revision: string };
export type PepperScorePartRoles = PartArrangement & {
  bindings?: PartRoleBindings;
  practice?: PartPractice;
  accompaniment?: Accompaniment;
};
export type PartEdit = Pick<PartRoleRule, 'visible' | 'print' | 'mixer' | 'mute' | 'gain'>;
export type PartChange = { key: string; id: string; edit: PartEdit };
export type PartTrack = Required<PartEdit> & Pick<PartRoleRule, 'role' | 'function'> & {
  id: string;
  /** Absent for an ambiguous or synthetic source staff. */
  key?: string;
  partId?: string;
  staff?: number;
  name: string;
  instrument: InstrumentId;
  gmSoundfont?: string;
  generated: boolean;
  bound: boolean;
  audible: boolean;
  controlled: readonly (keyof PartEdit)[];
};
export type PartMix = PartArrangement & {
  tracks: readonly PartTrack[];
  diagnostics: readonly PartRoleDiagnostic[];
  cursor?: string;
  reference: boolean;
  printReference: boolean;
};
export type PartPlaybackEvent = {
  key?: string;
  id: string;
  noteId?: string;
  midi: number;
  velocity: number;
  startSeconds: number;
  soundEndSeconds: number;
  gmSoundfont?: string;
};
export type PartPlayback = PartArrangement & {
  bpm: number;
  semitones: number;
  durationSeconds: number;
  events: readonly PartPlaybackEvent[];
  harmony: readonly { id: string; occurrence: number; startSeconds: number; symbol: string }[];
};
