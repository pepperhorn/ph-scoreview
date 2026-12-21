import { createElement, createRef } from 'react';
import { createRoot } from 'react-dom/client';
import PepperScore from '../packages/pepperscore/src/components/PepperScore';
// Runs in the same Chromium/Vite environment as performance.mjs.
import { parseMusicXml } from '../packages/pepperscore/src/lib/import';
import {
  buildPerformanceTimeline,
  buildBaseTimeline,
  deriveTimeline,
  playbackEventsFrom,
  eventsFromSeconds,
} from '../packages/pepperscore/src/lib/playback/timeline';
import { FluidPlayer, loadFluidPlayer } from '../packages/pepperscore/src/lib/fluid-player';

const check = (ok, message) => {
  if (!ok) throw Error(message);
};
const equal = (a, b, what) => check(JSON.stringify(a) === JSON.stringify(b), `${what}: ${JSON.stringify(a)} vs ${JSON.stringify(b)}`);
const note = (step, duration = 4, marks = '') =>
  `<note><pitch><step>${step}</step><octave>4</octave></pitch><duration>${duration}</duration><voice>1</voice><type>${duration === 2 ? 'eighth' : duration === 8 ? 'half' : 'quarter'}</type>${marks}</note>`;
const slur = (type) => `<notations><slur type="${type}" number="1"/></notations>`;
const dir = (mark, sound = '') => `<direction><direction-type>${mark}</direction-type>${sound}</direction>`;
const wedge = (type, number = 1) => `<wedge type="${type}" number="${number}"/>`;
const sound = (n) => `<sound dynamics="${n}"/>`;
const dyn = (name, value) => dir(`<dynamics><${name}/></dynamics>`, sound(value));
const bar = note('E', 4, slur('start')) + note('D') + note('C', 8, slur('stop'));
const run = note('C', 2).repeat(4) + note('D', 2).repeat(4);
const xml = (bars) =>
  `<score-partwise version="4.0"><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list><part id="P1">${bars.map((b, i) => `<measure number="${i + 1}">${i ? '' : '<attributes><divisions>4</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time></attributes><direction><direction-type><words>Andante</words></direction-type><sound tempo="88"/></direction>'}${b}</measure>`).join('')}</part></score-partwise>`;
const melody = xml([
  dyn('mf', 86) + bar,
  bar,
  dir(wedge('crescendo')) + run,
  dir(wedge('stop') + wedge('diminuendo')) + dyn('f', 104) + note('E') + note('D') + dir(wedge('stop')) + dyn('mf', 86) + note('C', 8),
]);
const plain = melody.replaceAll(/<slur [^>]*\/>/g, '');
const play = (x, bpm = 88) => buildPerformanceTimeline(parseMusicXml(x), { bpm });
const velocities = (x) => play(x).events.map((e) => e.velocity);
const expected = [77, 79, 81, 83, 86, 88, 90, 92, 94, 86, 77];

export async function verifyExpression() {
  const text = xml([
    sound(86) + bar,
    bar,
    dir('<words> Cresc. </words>') + run,
    dir('<words>dim.</words>', sound(104)) + note('E') + note('D') + sound(86) + note('C', 8),
  ]);
  for (const fixture of [melody, text, melody.replace('<f/>', '<pp/>')]) equal(velocities(fixture).slice(6), expected, 'beat-linear dynamics');
  equal(velocities(melody.replaceAll(/<sound dynamics="\d+"\/>/g, '')).slice(6), [82, 84, 86, 87, 89, 91, 93, 94, 96, 89, 82], 'symbols');
  const rise = dir(wedge('crescendo')),
    stop = dir(wedge('stop'));
  const two = note('C') + note('D');
  equal(velocities(xml([rise + two + stop + two])), [82, 93, 104, 104], 'unmarked stop holds');
  equal(velocities(xml([rise + two + two])), [82, 88, 93, 99], 'missing stop');
  equal(velocities(xml([rise + sound(139) + two + stop + two])), [125, 126, 127, 127], 'clamp');
  equal(
    velocities(xml([rise + sound(80) + note('C') + dir(wedge('stop', 2)) + note('D') + stop + sound(100) + two])),
    [72, 81, 90, 90],
    'number pairing'
  );
  equal(velocities(xml([rise.replace('</direction>', '<voice>2</voice></direction>') + two + stop + two])), [82, 82, 82, 82], 'voice isolation');
  equal(velocities(xml([rise + stop.replace('</direction>', '<offset>8</offset></direction>') + two + two])), [82, 93, 104, 104], 'offset');
  equal(velocities(xml([rise + stop + two + two])), [82, 82, 82, 82], 'zero-length wedge');
  equal(velocities(xml([rise + sound(80) + two + sound(100) + two])), [72, 81, 90, 90], 'missing stop with target');
  equal(velocities(xml([rise + sound(80) + two + sound(100) + two + stop + sound(120)])), [72, 81, 90, 99], 'explicit midpoint');
  equal(velocities(xml([sound(80) + two + sound(100) + two])), [72, 72, 90, 90], 'no implied ramp');
  equal(velocities(xml([dir('<words>dim.</words>') + two + two])), [82, 82, 82, 82], 'untargeted words');
  equal(
    velocities(melody.replace(wedge('stop') + wedge('diminuendo'), wedge('diminuendo') + wedge('stop'))).slice(6),
    expected,
    'reordered stop/start'
  );
  const secondStaff = '<backup><duration>16</duration></backup>' + (two + two).replaceAll('</voice>', '</voice><staff>2</staff>');
  const piano = parseMusicXml(xml([rise + sound(80) + two + stop + sound(100) + two + secondStaff]));
  const left = deriveTimeline(buildBaseTimeline(piano), { visiblePartIds: ['P1-2'] });
  equal(
    playbackEventsFrom(left, 0, 88).map((e) => e.velocity),
    [72, 81, 90, 90],
    'hidden piano staff still supplies unvoiced dynamics'
  );
  const scoped = (d) => d.replace('</direction>', '<voice>1</voice></direction>');
  const independent = play(xml([scoped(rise) + two + scoped(stop) + two + secondStaff]));
  equal(
    independent.events.filter((e) => e.partId === 'P1-2').map((e) => e.velocity),
    [82, 82, 82, 82],
    'voice-specific wedge stays on its staff'
  );
  const score = play(melody),
    stripped = play(plain);
  equal(score.positions, stripped.positions, 'playhead');
  equal(score.durationSeconds, stripped.durationSeconds, 'duration');
  const joins = [0, 1, 3, 4];
  const overlaps = (t) => t.events.map((e) => Math.round(1000 * (e.soundEndSeconds - e.endSeconds)));
  equal(
    overlaps(score),
    score.events.map((_, i) => (joins.includes(i) ? 20 : 0)),
    'slur joins'
  );
  equal(
    score.events.map((e) => ({ ...e, soundEndSeconds: e.endSeconds })),
    stripped.events,
    'written events'
  );
  const seek = score.events[1].startSeconds + 0.005;
  const base = buildBaseTimeline(parseMusicXml(melody));
  for (const events of [eventsFromSeconds(score, seek), playbackEventsFrom(structuredClone(base), seek, 88)])
    equal(events[0].midi, 62, 'no slur retrigger');
  equal(overlaps(play(melody, 400))[0], 15, 'fast tempo cap');
  equal(overlaps(play(melody.replaceAll('<step>D</step>', '<step>E</step>'))).slice(0, 3), [0, 20, 0], 'repeated pitch');
  equal(overlaps(play(xml([bar.replace(note('D'), '<note><rest/><duration>4</duration><voice>1</voice></note>')]))), [0, 0], 'rest');
  for (const [art, factor] of [
    ['staccato', 0.5],
    ['tenuto', 0.96],
  ]) {
    const e = play(xml([bar.replace('</notations>', `<articulations><${art}/></articulations></notations>`)])).events[0];
    check(Math.abs(e.soundEndSeconds - (factor * 60) / 88) < 1e-6, art);
  }
  const tied = play(
    xml([note('E', 4, '<tie type="start"/>' + slur('start')) + note('E', 4, '<tie type="stop"/>') + note('C', 8, slur('stop'))])
  );
  equal(overlaps(tied), [20, 0], 'tie remains one attack');
  const repeated = melody.replace('</measure></part>', '<barline location="right"><repeat direction="backward"/></barline></measure></part>');
  equal(velocities(repeated), [...velocities(melody), ...velocities(melody)], 'repeat');
  const pedal = (type) => dir(`<pedal type="${type}"/>`);
  const pedalled = play(xml([pedal('start') + bar.replace(note('D'), note('D') + pedal('change')) + pedal('stop')]), 60);
  equal(
    pedalled.events.map((e) => e.soundEndSeconds),
    [2, 2.02, 4],
    'pedal lift and re-pedal'
  );
  const chord = note('G').replace('<note>', '<note><chord/>');
  equal(overlaps(play(xml([bar.replace(note('D'), note('D') + chord)]))), [0, 0, 0, 0], 'ambiguous chord');
  const counter = '<backup><duration>16</duration></backup>' + (two + two).replaceAll('<voice>1', '<voice>2');
  const poly = play(xml([bar + counter]));
  equal(overlaps({ events: poly.events.filter((e) => e.voice === '2') }), [0, 0, 0, 0], 'independent voice');
  const numbered = bar
    .replace('</notations>', '<slur number="2" type="start"/></notations>')
    .replace(note('D'), note('D', 4, '<notations><slur number="2" type="stop"/></notations>'));
  equal(overlaps(play(xml([numbered]))), [20, 20, 0], 'overlapping slurs do not double extend');
  const changed = melody.replace(
    run,
    run.slice(0, run.indexOf(note('D', 2))) + '<direction><sound tempo="132"/></direction>' + note('D', 2).repeat(4)
  );
  equal(velocities(changed).slice(6), expected, 'tempo change');
  const mid = score.events[10].startSeconds;
  equal(
    playbackEventsFrom(base, mid, 88).map((e) => e.velocity),
    expected.slice(4),
    'mid-ramp seek'
  );
  const across = xml([two + note('E', 8, slur('start')), note('C', 8, slur('stop')) + two]);
  equal(overlaps(play(across)), [0, 0, 20, 0, 0, 0], 'linear barline');
  const jump = across.replace('</measure>', '<barline location="right"><repeat direction="backward"/></barline></measure>');
  equal(overlaps(play(jump)), [0, 0, 0, 0, 0, 20, 0, 0, 0], 'no slur across repeat jump');
  const scheduled = await transport(score);
  return { scheduled, ...(await render(score, stripped)) };
}

async function render(score, stripped) {
  const rate = 44100;
  const url = '/packages/pepperscore-sounds-core/soundfonts/fluidr3/acoustic_grand_piano.json';
  async function pcm(events) {
    const context = new OfflineAudioContext(1, Math.ceil(rate * score.durationSeconds), rate);
    const player = await loadFluidPlayer(context, url, 'piano');
    await player.loadNotes([60, 62, 64]);
    for (const e of events)
      player.start({ note: e.midi, time: e.startSeconds, duration: e.soundEndSeconds - e.startSeconds, velocity: e.velocity });
    return (await context.startRendering()).getChannelData(0);
  }
  const a = await pcm(score.events),
    b = await pcm(stripped.events);
  const reference = await pcm(
    stripped.events.map((e, i) => ({
      ...e,
      velocity: i < 6 ? 77 : expected[i - 6],
      soundEndSeconds: e.endSeconds + ([0, 1, 3, 4].includes(i) ? 0.02 : 0),
    }))
  );
  let error = 0;
  for (let i = 0; i < a.length; i++) error = Math.max(error, Math.abs(a[i] - reference[i]));
  check(error < 1e-6, 'PCM differs from scheduled reference: ' + error);
  const rms = score.events.slice(0, 6).map((e) => {
    let energy = 0;
    const start = Math.ceil(e.endSeconds * rate) + 2;
    for (let i = start; i < start + 800; i++) energy += (a[i] - b[i]) ** 2;
    return Math.sqrt(energy / 800);
  });
  equal(
    rms.map((x) => x > 1e-5),
    [true, true, false, true, true, false],
    'rendered joins'
  );
  return { velocities: score.events.slice(6).map((e) => e.velocity), rms, error };
}

// Observe the real minimal reader and worker path, forwarding every call to the real player.
async function transport(score) {
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host),
    ref = createRef();
  const calls = [],
    start = FluidPlayer.prototype.start;
  let timer;
  try {
    await new Promise((resolve, reject) => {
      timer = setTimeout(() => reject(Error('Minimal transport timed out at ' + calls.length + ' notes')), 30000);
      FluidPlayer.prototype.start = function (options) {
        calls.push(options);
        if (calls.length === score.events.length) resolve();
        return start.call(this, options);
      };
      let started = false;
      root.render(
        createElement(PepperScore, {
          musicXml: melody,
          chrome: 'minimal',
          persist: false,
          ref,
          assetBaseUrl: '/packages/pepperscore-sounds-core/',
          onError: reject,
          onRender() {
            if (started) return;
            started = true;
            ref.current.play().catch(reject);
          },
        })
      );
    });
    equal(
      calls.map((c) => [c.note, c.velocity]),
      score.events.map((e) => [e.midi, e.velocity]),
      'built-in schedule'
    );
    for (const [i, call] of calls.entries()) {
      const e = score.events[i];
      check(Math.abs(call.duration - (e.soundEndSeconds - e.startSeconds)) < 1e-6, 'scheduled duration ' + i);
    }
    return calls.length;
  } finally {
    clearTimeout(timer);
    FluidPlayer.prototype.start = start;
    root.unmount();
    host.remove();
  }
}
