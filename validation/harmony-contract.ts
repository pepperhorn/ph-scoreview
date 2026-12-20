import type { Accompaniment, AccompanimentProfile, PepperScorePartRoles, PepperScoreProps, PartRoleBindings, PartMix, PartPlayback, PartChange } from 'pepperscore';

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
// @ts-expect-error A generated track cannot print.
const printable: PartRoleBindings = { version: 1, generated: { bass: { role: 'accompaniment', function: 'bass', print: true } } };

const profile: AccompanimentProfile = 'ukulele';
const profiled: Accompaniment = { staffId: 'P1-1', profile, rangeLevel: 'beginner' };
// @ts-expect-error Only the twelve accompaniment profiles are accepted.
const wrongProfile: Accompaniment = { staffId: 'P1-1', profile: 'viola' };
// @ts-expect-error Only existing reader levels are accepted.
const wrongLevel: Accompaniment = { staffId: 'P1-1', rangeLevel: 'expert' };
// @ts-expect-error T5 owns chord voice.
const chordVoice: Accompaniment = { staffId: 'P1-1', chordVoice: 'piano' };
// @ts-expect-error T5 owns shapes.
const shapes: Accompaniment = { staffId: 'P1-1', shapes: {} };
// @ts-expect-error T6 owns frame mode.
const frameMode: Accompaniment = { staffId: 'P1-1', frameMode: 'both' };
