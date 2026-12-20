import type { Accompaniment, AccompanimentProfile, PepperScorePartRoles, PepperScoreProps, PartRoleBindings, PartMix, PartPlayback, PartChange, CardFace, CardShape, ShapeChoice, ShapeBundle, PartRoleDiagnostic, PartPlaybackEvent } from 'pepperscore';

const bindings: PartRoleBindings = {
  version: 1,
  parts: { P1: { role: 'melody', staves: { 2: { role: 'accompaniment', function: 'chords' } } } },
  generated: { bass: { role: 'accompaniment', function: 'bass', gain: 75 } },
};
const partRoles: PepperScorePartRoles = {
  arrangement: 'duet', edition: 'concert', revision: '1', bindings,
  practice: { targets: [{ partId: 'P1', staff: 2 }], printReferences: true },
  accompaniment: { staffId: 'P1-1', generate: ['chords', 'bass'], reference: true },
};
const legacy: PepperScoreProps = { musicXml: '', onReady({ parts }) { parts.map(p => p.sourcePart); } };
const disabled: PepperScoreProps = { ...legacy, partRoles: false };
const combined: PepperScoreProps = {
  ...legacy, partRoles,
  onReady({ parts }) { parts.map(p => [p.partId, p.staff, p.id]); },
  onMixChange(mix: PartMix | null) { mix?.tracks.map(t => [t.key, t.gain, t.mute, t.controlled]); },
  onPartChange(change: PartChange) { change.edit.visible; },
  onPlaybackEvents(playback: PartPlayback | null) { playback?.events.map(e => [e.key, e.midi, e.startSeconds]); },
};
const rolesOnly: PepperScoreProps = { ...combined, partRoles: { ...partRoles, accompaniment: undefined } };
// @ts-expect-error Generated functions must match their keys.
const wrong: PartRoleBindings = { version: 1, generated: { bass: { role: 'accompaniment', function: 'chords' } } };
const chordsTab: PartRoleBindings = { version: 1, generated: {
  chords: { role: 'accompaniment', function: 'chords', visible: true, print: true },
} };
void chordsTab;
// @ts-expect-error Generated bass cannot be visible.
const visibleBass: PartRoleBindings = { version: 1, generated: { bass: { role: 'accompaniment', function: 'bass', visible: true } } };
// @ts-expect-error Generated bass cannot print.
const printable: PartRoleBindings = { version: 1, generated: { bass: { role: 'accompaniment', function: 'bass', print: true } } };

const profile: AccompanimentProfile = 'ukulele';
const profiled: Accompaniment = { staffId: 'P1-1', profile, rangeLevel: 'beginner' };
// @ts-expect-error Only the twelve accompaniment profiles are accepted.
const wrongProfile: Accompaniment = { staffId: 'P1-1', profile: 'viola' };
// @ts-expect-error Only existing reader levels are accepted.
const wrongLevel: Accompaniment = { staffId: 'P1-1', rangeLevel: 'expert' };
const face: CardFace = 'guitar';
const barre: CardShape['barres'][number] = { fromString: 6, toString: 1, fret: 1, finger: 1 };
const shape: CardShape = {
  cardId: 'published', cardRevision: '1', face, cardSymbol: 'Fmaj', shapeHash: '', pitchHash: '',
  baseFret: 1, strings: [{ string: 1, openMidi: 64, fret: 1, finger: 1 }], barres: [barre],
};
const choice: ShapeChoice = { chord: 'F', concertKey: 'C', capo: 0, shape };
const bundle: ShapeBundle = {
  arrangement: 'duet', edition: 'concert', revision: '1', version: 1, songId: 'song', sourceHash: '',
  generatorHash: '', cardIndexHash: '', overridesHash: '', libraryVersion: '1',
  songDefaults: [], overrides: [{ ...choice, eventId: 'event', occurrence: 0 }], approvedCards: [choice],
};
const chordVoice: Accompaniment = { staffId: 'P1-1', chordVoice: 'piano' };
const shapes: Accompaniment = { staffId: 'P1-1', chordVoice: face, shapes: bundle };
const gap: PartRoleDiagnostic = { origin: 'generation', target: 'event', reason: 'Missing shape',
  missingShape: { chord: 'F', concertKey: 'C', capo: 0, face } };
const fallback: PartPlaybackEvent = { id: 'backing:chords', midi: 60, velocity: 82, startSeconds: 0,
  soundEndSeconds: 1, gmSoundfont: 'acoustic_grand_piano' };
// @ts-expect-error Digit is internal.
type Digit = import('pepperscore').Digit;
// @ts-expect-error A fretted voice requires one of the three approved faces.
const otherVoice: Accompaniment = { staffId: 'P1-1', chordVoice: 'bass' };
// @ts-expect-error T6 owns frame mode.
const frameMode: Accompaniment = { staffId: 'P1-1', frameMode: 'both' };
