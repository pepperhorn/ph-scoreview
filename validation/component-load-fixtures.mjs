// Durations in twelfths of a quarter. Each row starts on a distinct pitch.
const quarters = [12, 12, 12, 12];
const six = [12, 12, 6, 6, 6, 6];
const shapes = [
  ['Short', 'CD', [[12, 12, 12, 6, 6], ...Array(3).fill(quarters)], i => i ? 1 : 2],
  ['Triplets', 'EF', [[6, 18, 4, 4, 4, 6, 6], ...Array(6).fill(six), quarters], i => i ? 3 : 4],
  ['Compound', 'GA', [...Array(15).fill([6, 6, 24]), [18, 18]], i => i < 9 ? 2 : 1],
  ['Long', 'AB', [...Array(15).fill(six), quarters, quarters], i => i < 15 ? 2 : 1],
  ['Primer', 'BC', Array(5).fill(quarters), () => 1],
];

const types = { 4: 'eighth', 6: 'eighth', 12: 'quarter', 18: 'quarter', 24: 'half' };
export const songs = shapes.map(([title, [first, second], bars, chords]) => {
  const meter = title === 'Compound' ? [6, 8] : [4, 4];
  const attributes = `<attributes><divisions>12</divisions><key><fifths>0</fifths></key>
    <time><beats>${meter[0]}</beats><beat-type>${meter[1]}</beat-type></time>
    <clef><sign>G</sign><line>2</line></clef></attributes><direction><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>120</per-minute></metronome></direction-type><sound tempo="120"/></direction>`;
  const measures = bars.map((bar, i) => {
    const notes = bar.map((duration, j) => {
      const step = !i && j < 2 ? [first, second][j] : 'CDEFGAB'[(2 * i + j) % 7];
      const sharp = i === 2 && j === 1;
      const pitch = i === 1 && !j ? '<rest/>' :
        `<pitch><step>${step}</step>${sharp ? '<alter>1</alter>' : ''}<octave>4</octave></pitch>`;
      const harmony = j < chords(i) ? `<harmony><root><root-step>${step}</root-step></root><kind>major</kind></harmony>` : '';
      const triplet = duration === 4 ? '<time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification>' : '';
      return `${harmony}<note>${pitch}<duration>${duration}</duration><type>${types[duration]}</type>${duration === 18 ? '<dot/>' : ''}${sharp ? '<accidental>sharp</accidental>' : ''}${triplet}</note>`;
    }).join('');
    return `<measure number="${i + 1}">${i ? '' : attributes}${notes}</measure>`;
  }).join('');
  const xml = `<score-partwise version="4.0"><work><work-title>${title}</work-title></work>
    <part-list><score-part id="P1"><part-name>Melody</part-name></score-part></part-list>
    <part id="P1">${measures}</part></score-partwise>`;
  return { title, first, second, measures: bars.length, onset: bars[0][0] / 24, xml };
});
