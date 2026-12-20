import { bundle, choice, corpus, identity, synthetic } from './card-vectors.mjs';

const attributes = '<attributes><divisions>1</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>';
const note = '<note><pitch><step>E</step><octave>4</octave></pitch><duration>4</duration><type>whole</type></note>';
const harmony = (step, kind = 'major', extra = '') =>
  `<harmony id="chord-${step}"><root><root-step>${step}</root-step></root><kind>${kind}</kind>${extra}</harmony>`;
const forward = '<barline location="left"><repeat direction="forward"/></barline>';
const backward = '<barline location="right"><repeat direction="backward"/></barline>';
const ending = '<barline location="left"><ending number="1" type="start"/></barline>';
const endRepeat = '<barline location="right"><ending number="1" type="stop"/><repeat direction="backward"/></barline>';

function melodyScore(bars, partCount = 1) {
  const parts = Array.from({ length: partCount }, (_, index) => {
    const id = 'P' + (index + 1);
    const name = index ? 'Flute ' + index : 'Guitar';
    const definition = `<score-part id="${id}"><part-name>${name}</part-name></score-part>`;
    const measures = bars.map(([before, after], bar) =>
      `<measure number="${bar + 1}">${bar ? '' : attributes}${index ? '' : before}${note}${index ? '' : after}</measure>`);
    return { definition, music: `<part id="${id}">${measures.join('')}</part>` };
  });
  return '<score-partwise version="4.0"><work><work-title>Accompaniment study</work-title></work><part-list>'
    + parts.map(part => part.definition).join('') + '</part-list>' + parts.map(part => part.music).join('') + '</score-partwise>';
}

export const longScore = (bars, parts) => melodyScore(Array.from({ length: bars }, (_, i) => [i ? '' : harmony('C'), '']), parts);
export const vectorScore = melodyScore([
  [harmony('C'), ''], [harmony('G', 'dominant'), ''], [harmony('F'), ''],
]);
export const slashScore = melodyScore([[harmony('F', 'major', '<bass><bass-step>C</bass-step></bass>'), '']]);
export const repeatScore = melodyScore([[forward + harmony('C'), backward]]);
export const restoreScore = melodyScore([
  [forward + harmony('C'), ''], [ending + harmony('F'), endRepeat], [forward, ''], ['', backward],
]);

export const pinned = {
  'guitar-top3': [choice('C', corpus.cTop), choice('G7', corpus.g7Top), choice('F', corpus.fTop)],
  guitar: [choice('F', corpus.fSix)],
  ukulele: [choice('C', corpus.cUke)],
};
export const alternatives = [
  { eventId: 'chord-C', occurrence: 0, ...choice('C', corpus.cUke) },
  { eventId: 'chord-C', occurrence: 1, ...choice('C', synthetic([2, 4, 1, 7], 'ukulele')) },
];

export function rolesForTab(xml, {
  face = 'guitar-top3', visible = true, print = true, reference = false, only = false,
  parts = 1, cards = pinned[face] ?? [], overrides = [],
} = {}) {
  const chords = { role: 'accompaniment', function: 'chords' };
  if (visible !== null) chords.visible = visible;
  if (print !== null) chords.print = print;
  return { ...identity, bindings: {
    version: 1,
    parts: Object.fromEntries(Array.from({ length: parts }, (_, index) =>
      ['P' + (index + 1), { role: 'melody', ...(only ? { visible: false, print: false } : {}) }])),
    generated: { chords },
  }, accompaniment: {
    staffId: 'P1-1', generate: ['chords', 'bass'], reference, chordVoice: face,
    shapes: bundle({ xml, approvedCards: cards, overrides }),
  } };
}
