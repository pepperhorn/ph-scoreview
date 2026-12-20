// Offline fixture producer. Run node validation/fixtures/harmony/card-vectors.mjs to print the golden data.
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const guitar = [40, 45, 50, 55, 59, 64], uke = [67, 60, 64, 69];
const top = 'guitar-top3';
export const identity = { arrangement: 'first-songs', edition: 'concert', revision: '1' };
export const hash = text => 'sha256:' + createHash('sha256').update(text, 'utf8').digest('hex');

export const source = `<score-partwise version="4.0">
  <work><work-title>Prélude</work-title></work>
  <part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>
  <part id="P1">
    <measure number="1">
      <attributes><divisions>1</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time></attributes>
      <harmony id="c"><root><root-step>C</root-step></root><kind>major</kind></harmony>
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>4</duration></note>
      <harmony><root><root-step>F</root-step></root><kind>major</kind><offset>1</offset></harmony>
    </measure>
    <measure number="2">
      <note><pitch><step>F</step><octave>4</octave></pitch><duration>4</duration></note>
    </measure>
  </part>
</score-partwise>`;

// Chordcards 32de7b405d and OpenChords 3bde09e314, revision 1.
// Printed pins: beginner-20 front and uke-guitar-beginner-20 back/front.
// Six-string F: OpenChords supplies the barre bounds. Chordl fb1c126 dbPositionToChord
// takes the barre label from the fret-1 contacts of the position (index finger).
const pins = {
  cTop: ['v_3TQCZ99FH6CXPZ8WCPXER1QW92', top, 'Cmaj', [null,null,null,0,1,0], [null,null,null,null,1,null], [],
    'ab4cd25a552acc967c12a6555bbd9a3e75c6b229ec12c65fc4518b3d4e0c7b60', '45d6e1f3724cacbbd2dc5b546cb368cef8b656732340cf2ac00238fd00a989b5'],
  g7Top: ['v_03PBJS7ZH13A4TF2P6Z72BQ9T9', top, 'G7', [null,null,null,0,0,1], [null,null,null,null,null,1], [],
    '071109b32ef2112c5acc4296b54e0de89bcdbf0e7d0d55c86f2f350d369ff606', 'f02e6dd3e3ed912428fb64187f8d61c9ad597897f89cb2209d216f24d9f2793a'],
  fTop: ['v_2SCG53BMS74T2S8DN1M9TTG8R1', top, 'Fmaj', [null,null,null,2,1,1], [null,null,null,2,1,1], [],
    '8b9c5bea1289025a57d673070a1b65fb31081f6301fdfc205c65a0082c06e4da', 'd6fecad5b88f3ceb6fbd61fa28f627c8db446eab74791db914c346a30c66b931'],
  fSix: ['v_01AY23YE9E0RY5S86W9GH7RMNG', 'guitar', 'Fmaj', [1,3,3,2,1,1], [null,3,4,2,null,null], [[6,1,1,1]],
    '6945fbeef4f502c07bf9aee9d3a52467a4c9ebb8cd44c023734b7e8cd82f2df9', '4cc5f0124695cc0fad7c9694d9464c8ce6bb55614e35ff87e72970ed61b17130'],
  cUke: ['v_5S72GWFEEZEAYJ66AM244DDZBV', 'ukulele', 'Cmaj', [0,0,0,3], [null,null,null,3], [],
    'ac23baf3f64e26702bfd2931700df584d107aac0fc969c8e827719f95f13f64f', 'e210007a3733ebe70a972e6321e1684b6160f1486fd6ede6f2287906c570c4ce'],
};

function shapeFor(cardId, face, cardSymbol, frets, fingers = [], barres = []) {
  const tuning = face === 'ukulele' ? uke : guitar;
  return {
    cardId, cardRevision: '1', face, cardSymbol, baseFret: 1,
    strings: tuning.map((openMidi, index) => ({
      string: tuning.length - index, openMidi, fret: frets[index],
      ...(fingers[index] == null ? {} : { finger: fingers[index] }),
    })),
    barres: barres.map(([fromString, toString, fret, finger]) => ({ fromString, toString, fret, finger })),
  };
}

export const corpus = Object.fromEntries(Object.entries(pins).map(([name, pin]) => [
  name, { ...shapeFor(...pin.slice(0, 6)), shapeHash: 'sha256:' + pin[6], pitchHash: 'sha256:' + pin[7] },
]));

export function shapeStrings(shape, capo) {
  const midi = shape.strings.flatMap(({ openMidi, fret }) => fret === null ? [] : [openMidi + fret + capo]);
  return [
    ['shape/1', 'fretted', shape.face, shape.strings.map(s => s.openMidi), 'capo=' + capo, shape.strings.map(s => s.fret ?? 'x')].join('|'),
    'pitch/1|' + midi.sort((a, b) => a - b).join(','),
  ];
}

export function choice(chord, shape, capo = 0, concertKey = 'C') {
  if (capo || !shape.shapeHash) {
    const [shapeText, pitchText] = shapeStrings(shape, capo);
    shape = { ...shape, shapeHash: hash(shapeText), pitchHash: hash(pitchText) };
  }
  return { chord, concertKey, capo, shape };
}

export function synthetic(frets, face = top) {
  return shapeFor('test-' + frets.join('-'), face, 'Test only', frets);
}

function packed(entry) {
  const c = entry.shape;
  const strings = c.strings.map(s => [s.string, s.openMidi, s.fret, s.finger ?? null]);
  const barres = [...c.barres].sort((a, b) => a.fromString - b.fromString || a.toString - b.toString
    || a.fret - b.fret || a.finger - b.finger).map(b => [b.fromString, b.toString, b.fret, b.finger]);
  const card = [c.cardId, c.cardRevision, c.face, c.cardSymbol, c.shapeHash, c.pitchHash, c.baseFret, strings, barres];
  const slot = [entry.chord, entry.concertKey, entry.capo, card];
  return JSON.stringify('eventId' in entry ? [entry.eventId, entry.occurrence, ...slot] : slot);
}
const sorted = choices => '[' + choices.map(packed).sort().join(',') + ']';

export function bundleStrings({ approvedCards, songDefaults, overrides }) {
  return [`["cards/1",${sorted(approvedCards)}]`, `["overrides/1",${sorted(songDefaults)},${sorted(overrides)}]`];
}

export function bundle({ xml = source, approvedCards = [], songDefaults = [], overrides = [] } = {}) {
  const lists = { approvedCards, songDefaults, overrides };
  const [cards, choices] = bundleStrings(lists);
  return {
    ...identity, version: 1, songId: 'prélude', libraryVersion: 'cards@0.3.0/guitar@0.3.1',
    generatorHash: hash('PepperScore T5 offline fixture producer/1'),
    sourceHash: hash(xml.replace(/^\uFEFF/, '')), cardIndexHash: hash(cards), overridesHash: hash(choices), ...lists,
  };
}

export const golden = bundle({
  approvedCards: [choice('F', corpus.fSix)],
  overrides: [{ eventId: 'P1-1-h0-1', occurrence: 0, ...choice('F', corpus.fSix) }],
});

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const shape of Object.values(corpus)) {
    const [shapeText, pitchText] = shapeStrings(shape, 0);
    if (hash(shapeText) !== shape.shapeHash || hash(pitchText) !== shape.pitchHash) throw Error('Pinned record changed: ' + shape.cardId);
  }
  const replacement = 'sha256:' + '0'.repeat(64);
  const rejected = ['sourceHash', 'cardIndexHash', 'overridesHash'].map(field => ({
    field, replacement, reason: 'Rejected shape bundle',
  }));
  const blocked = ['shapeHash', 'pitchHash'].map(field => {
    const [override] = golden.overrides;
    const altered = { ...override, shape: { ...override.shape, [field]: replacement } };
    const { overridesHash } = bundle({ approvedCards: golden.approvedCards, overrides: [altered] });
    return { field: 'overrides[0].shape.' + field, replacement, overridesHash, reason: 'Invalid shape' };
  });
  console.log(JSON.stringify({
    source, bundle: golden, canonical: [...shapeStrings(corpus.fSix, 0), ...bundleStrings(golden)],
    tampered: [...rejected, ...blocked],
  }, null, 2));
}
