import './styles.css';
import PepperScore from './components/PepperScore';
import type { PepperScoreProps } from './components/PepperScore';

export { PepperScore };
export default PepperScore;
export type { PepperScoreProps, PepperScoreHandle, PepperScoreReadyInfo, PepperScoreClickInfo, PepperScoreHighlight, PepperScoreInsets, PepperScoreScrollTarget, PepperScoreScrollOptions } from './components/PepperScore';
export type { ChromePreset, PepperScoreControls } from './lib/chrome';
export type { PepperScoreSettings, PepperScoreAnnotationSizes, AnnotationSize } from './lib/prefs';
export type { InstrumentId, RangeLevel, SwitchInstrumentId } from './lib/instrument-model';
export type { ExternalClock, ClockEvent } from './lib/clock';
export type { SoundSource } from './lib/sounds';
export type { SoundPackName } from './lib/assets';
export { SOUNDS_VERSION, defaultAssetBaseUrl } from './lib/assets';
export { preloadVerovio } from './lib/verovio-runtime';
/** @deprecated Use PepperScore. Kept for one release. */
export const Reader = PepperScore;
/** @deprecated Use PepperScoreProps. Kept for one release. */
export type ReaderProps = PepperScoreProps;

export { THEME_TOKENS, BAR_ITEM_IDS, CRF_PITCH_COLOURS, mergeSkins, tokenVariable, skinStyle, skinKey } from './lib/skin';
export type { PepperScoreSkin, ThemeToken, BarItemId, PitchPalette, PitchClass } from './lib/skin';
export type { PepperScorePartRoles, PartArrangement, PartRoleRule, PartRoleBindings, PartRoleDiagnostic,
  PartPractice, Accompaniment, AccompanimentProfile, CardFace, CardShape, ShapeChoice, ShapeBundle, PartEdit, PartChange, PartTrack, PartMix, PartPlaybackEvent, PartPlayback } from './lib/part-roles/contract';
