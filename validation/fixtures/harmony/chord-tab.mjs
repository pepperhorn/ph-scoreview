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

const guitarNote = (duration, type) => note.replace('<duration>4</duration>', '<duration>' + duration + '</duration>')
  .replace('<type>whole</type>', '<type>' + type + '</type>');

export function quarterSong(repeat) {
  const roots = ['C', 'F', 'G', 'C', 'A', 'F', 'G', 'C'];
  const melody = ['E', 'F', 'G', 'E'].map(step => guitarNote(1, 'quarter').replace('<step>E', '<step>' + step)).join('');
  const xml = melodyScore(roots.map((root, bar) => [
    (repeat && bar === 2 ? forward : '') + harmony(root).replace('chord-' + root, 'change-' + bar),
    repeat && bar === 3 ? backward : '',
  ])).replaceAll(note, melody);
  const cards = [...new Set(roots)].map((root, index) => choice(root, synthetic([index, 2, 1, 3], 'ukulele')));
  const overrides = repeat ? [2, 3].map(bar => ({
    eventId: 'change-' + bar, occurrence: 1, ...choice(roots[bar], synthetic([3, 4, 2, 7], 'ukulele')),
  })) : [];
  return { xml, cards, overrides };
}

export function denseScore(changes, { passes = 2, fallback = false, bars = 2, distinct = false, face = 'ukulele' } = {}) {
  const roots = fallback ? ['C', 'D', 'G', 'F'] : ['C', 'F', 'G', 'A'];
  const ids = roots.slice(0, changes).map(root => 'chord-' + root);
  const chordNotes = roots.slice(0, changes).map(root => harmony(root) + guitarNote(4 / changes, changes === 2 ? 'half' : 'quarter')).join('');
  const first = forward + chordNotes + backward.replace('direction="backward"', `direction="backward" times="${passes}"`);
  const xml = melodyScore([['', ''], ...Array.from({ length: bars - 1 }, () => ['', ''])]).replace(note, first);
  const card = (i, pass) => synthetic(face === 'ukulele' ? [2 + pass, 4, 1 + i, 7] : [0, 2 + pass, 4, 1 + i, 7, 0], face);
  const variants = distinct ? Array.from({ length: passes }, (_, pass) => pass) : [0, 1];
  const overrides = ids.flatMap((eventId, i) => variants.filter(pass => !fallback || i !== 1 || pass === 0)
    .map(pass => ({ eventId, occurrence: pass, ...choice(roots[i], card(i, pass)) })));
  return { xml, overrides, cards: roots.flatMap((root, i) => fallback && i === 1 ? [] : [choice(root, card(i, 0))]) };
}

export function laterLineScore() {
  const roots = ['C', 'F', 'G', 'A'];
  const repeats = (bar, changes) => roots.slice(0, changes).map(root => ({
    root, id: `later-${bar}-${root}`,
    xml: harmony(root).replace('chord-' + root, `later-${bar}-${root}`),
  }));
  const early = repeats(2, 4), late = repeats(5, 2);
  const shortNotes = Array.from({ length: 16 }, (_, i) => guitarNote(1, '16th')
    .replace('<step>E</step>', `<step>${['C', 'D', 'F', 'G'][i % 4]}</step><alter>${i % 2 ? -1 : 1}</alter>`)
    .replace('</type>', `</type><accidental>${i % 2 ? 'flat' : 'sharp'}</accidental>`));
  const changedKey = '<attributes><key><fifths>-2</fifths></key></attributes>';
  const body = melodyScore(Array.from({ length: 8 }, () => ['', '']), 2)
    .replaceAll('<divisions>1</divisions>', '<divisions>4</divisions>')
    .replaceAll(note, guitarNote(16, 'whole'));
  const xml = body.replace(/<part id="P1">[\s\S]*?<\/part>/, part => part
    .replace(/<measure number="2">.*?<\/measure>/, `<measure number="2">${forward}${early.map(event => event.xml + guitarNote(4, 'quarter')).join('')}${backward}</measure>`)
    .replace(/<measure number="5">.*?<\/measure>/, `<measure number="5">${changedKey}${forward}${late.map((event, index) =>
      event.xml + shortNotes[index]).join('') + shortNotes.slice(late.length).join('')}${backward}</measure>`));
  const shape = (i, pass) => synthetic([2 + pass, 4, 1 + i, 7], 'ukulele');
  const cards = roots.flatMap((root, index) => ['C', 'Bb'].map(key => choice(root, shape(index, 0), 0, key)));
  const overrides = [...early, ...late].map(({ root, id }) => ({
    eventId: id, occurrence: 1, ...choice(root, shape(roots.indexOf(root), 1), 0, id.startsWith('later-5') ? 'Bb' : 'C'),
  }));
  return { xml, cards, overrides };
}

export function ensembleScore(grand = false) {
  const xml = melodyScore([[harmony('C'), ''], [harmony('F'), '']], 2);
  if (!grand) return xml;
  return xml.replace(/<part id="P1">([\s\S]*?)<\/part>/, (_, content) => '<part id="P1">' + content
    .replace('<clef>', '<staves>2</staves><clef>')
    .replace('</attributes>', '<clef number="2"><sign>F</sign><line>4</line></clef></attributes>')
    .replaceAll(note, note.replace('</note>', '<staff>1</staff></note>') + '<backup><duration>4</duration></backup>' +
      note.replace('<octave>4</octave>', '<octave>3</octave>').replace('</note>', '<staff>2</staff></note>'))
    + '</part>');
}

export function importedTabScore() {
  const tab = '<part id="TAB">' + [1, 2].map(bar => `<measure number="${bar}">`
    + (bar === 1 ? attributes.replace('<sign>G</sign><line>2</line>', '<sign>TAB</sign><line>5</line>') : '')
    + note.replace('</note>', '<notations><technical><string>1</string><fret>0</fret></technical></notations></note>')
    + '</measure>').join('') + '</part>';
  return ensembleScore().replace('<score-part id="P2">', '<score-part id="TAB"><part-name>Guitar TAB</part-name></score-part><score-part id="P2">')
    .replace('<part id="P2">', tab + '<part id="P2">');
}

export function hiddenHarmonyScore(bars = 1) {
  const change = harmony('F', 'major', '<bass><bass-step>C</bass-step></bass>');
  const offNote = '<harmony id="off-note"><root><root-step>A</root-step></root><kind>major</kind><offset>-1</offset></harmony>';
  const events = change + guitarNote(2, 'half') + offNote + guitarNote(2, 'half');
  let bar = 0;
  return melodyScore(Array.from({ length: bars }, () => ['', ''])).replaceAll(note, () => {
    const index = bar++;
    return index === 0 || index === bars - 1 ? events.replaceAll('id="', `id="bar-${index}-`) : note;
  });
}

export const pinned = {
  'guitar-top3': [choice('C', corpus.cTop), choice('G7', corpus.g7Top), choice('F', corpus.fTop)],
  guitar: [choice('F', corpus.fSix)],
  ukulele: [choice('C', synthetic([5, 2, 3, 1], 'ukulele'))],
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
