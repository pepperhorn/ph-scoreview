import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { checkForwardHolds, checkMeasureSeek } from './harmony-transport.mjs';

const near = (actual, expected, label) =>
  assert.ok(Math.abs(actual - expected) < 1e-6, `${label ?? 'Time'}: expected ${expected}, got ${actual}`);
const audible = (db, label) => assert.ok(db > -60, `${label}: missing audio (${db} dBFS)`);
const silent = (db, label) => assert.ok(db < -80, `${label}: expected silence (${db} dBFS)`);
const xml = (body, attrs = '<divisions>6</divisions><time><beats>4</beats><beat-type>4</beat-type></time>') =>
  `<score-partwise version="4.0"><part-list><score-part id="P1"><part-name>Melody</part-name></score-part></part-list>
  <part id="P1"><measure number="1"><attributes>${attrs}</attributes>${body}</measure></part></score-partwise>`;
const chord = (id, root, kind, offset = 0) =>
  `<harmony id="${id}"><root><root-step>${root}</root-step></root><kind>${kind}</kind><offset>${offset}</offset></harmony>`;
const rest = ticks => `<note><rest/><duration>${ticks}</duration></note>`;
const tempo = (unit, dotted = false) => `<direction><direction-type><metronome><beat-unit>${unit}</beat-unit>${dotted ? '<beat-unit-dot/>' : ''}<per-minute>120</per-minute></metronome></direction-type></direction>`;

async function projection(page) {
  const result = await page.evaluate(() => proof.project());
  assert.deepEqual(result.worker, result.direct);
  assert.deepEqual(result.beats, [1, 4, 4, 4, 4, 4]);
  assert.deepEqual(result.changes.map(c => [c.event.id, c.bar, c.event.position.beat, c.notes?.chords, c.notes?.bass]), [
    ['pickup-slash', 0, '1/2', [60, 65, 69], 36],
    ['minor-sixth', 1, '1/3', [65, 68, 72, 74], 41],
    ['forward-slash', 2, '1/2', [55, 60, 64], 43],
    ['same-slash', 2, '1', [55, 60, 64], 43],
    ['independent-slash', 2, '2', [65, 69, 72], 43],
    ['midbar-diminished', 2, '5/2', [59, 62, 65], 47],
    ['unsupported', 2, '3', undefined, undefined],
    ['first-ending', 4, '0', [55, 59, 62, 65], 43],
    ['second-ending', 5, '1', [58, 62, 64], 46],
    ['silence', 5, '3', undefined, undefined],
  ]);
  assert.equal(result.changes[6].diagnostic, 'Unsupported harmony Fcluster (unsupported)');
  assert.equal(result.changes[9].diagnostic, undefined);
  assert.deepEqual(result.changes[1].notes.reference.map(({ step, alter }) => [step, alter]), [['F', 0], ['A', -1], ['C', 0], ['D', 0]]);
  assert.deepEqual(result.changes[8].notes.reference.map(({ step, alter }) => [step, alter]), [['B', -1], ['D', 0], ['F', -1]]);
  const marked = result.visits.filter(v => v.id);
  const at = [.25, 2 / 3, 4, 4.5, 5.5, 6, 6.5, 11.5, 15.5, 47 / 3, 19, 19.5, 20.5, 21, 21.5, 26.5, 27.5, 29.5];
  assert.equal(marked.length, at.length);
  marked.forEach((visit, i) => near(visit.startSeconds, at[i], visit.id));
  assert.deepEqual(marked.filter(v => v.restart).map(v => [v.id, v.occurrence]), [['pickup-slash', 1]]);
  assert.deepEqual(marked.filter(v => v.id.endsWith('ending')).map(v => v.id), ['first-ending', 'second-ending']);
  assert.deepEqual(result.authored.filter(e => e.midi === 72).map(e => [
    e.startSeconds / 2, e.endSeconds / 2, e.visualSegments.map(s => s.noteId),
  ]), [[2.5, 4.5, ['P1-1-1-3', 'P1-1-2-0']], [17.5, 19.5, ['P1-1-1-3', 'P1-1-2-0']]]);
  assert.equal(result.backing.some(a => [4.5, 6.5, 19.5, 21.5, 26.5, 29.5].includes(a.startSeconds)), false);
  const gBass = result.backing.filter(a => a.partId === 'backing:bass' && a.midi === 43 && a.startSeconds < 7);
  assert.deepEqual(gBass.map(a => [a.startSeconds, a.soundEndSeconds]), [[4, 6]], 'F/G keeps the independent G bass');
  assert.deepEqual(result.backing.filter(a => a.startSeconds === 11.5).map(a => a.soundEndSeconds), Array(5).fill(15.5));

  const fast = await page.evaluate(() => proof.project(undefined, 240, 1.125));
  const hold = fast.backing.filter(a => a.startSeconds === 1.125);
  assert.deepEqual(hold.map(a => a.midi), [65, 68, 72, 74, 41]);
  hold.forEach(a => near(a.soundEndSeconds - a.startSeconds, .875, 'remaining Fm6 at double speed'));
  const shift = await page.evaluate(() => proof.project(undefined, 120, 0, 2));
  assert.deepEqual(shift.changes[0].notes.chords, [62, 67, 71]);
  assert.equal(shift.changes[0].notes.bass, 38);
  const transposing = xml(chord('written-c', 'C', 'major') + rest(24),
    '<divisions>6</divisions><transpose><diatonic>-1</diatonic><chromatic>-2</chromatic></transpose>');
  const written = await page.evaluate(score => proof.project(score, 120, 0, 0, 'written'), transposing);
  assert.deepEqual(written.changes[0].notes.chords, [58, 62, 65]);
  assert.deepEqual(written.changes[0].notes.reference.map(p => p.midi), [60, 64, 67]);

  const fourFour = xml(tempo('quarter') + chord('early', 'C', 'suspended-second', 2)
    + chord('next', 'C', 'suspended-fourth', 4) + chord('release', 'C', 'none', 6) + rest(24));
  const sixEight = xml(tempo('quarter', true) + chord('early', 'C', 'suspended-second', 3)
    + chord('next', 'C', 'suspended-fourth', 6) + chord('release', 'C', 'none', 9) + rest(18),
  '<divisions>6</divisions><time><beats>6</beats><beat-type>8</beat-type></time>');
  const triplet = await page.evaluate(score => proof.project(score), fourFour);
  const compound = await page.evaluate(score => proof.project(score), sixEight);
  assert.deepEqual(triplet.changes.map(c => c.event.position.beat), ['1/3', '2/3', '1']);
  assert.deepEqual(compound.changes.map(c => c.event.position.beat), ['1/2', '1', '3/2']);
  assert.deepEqual(triplet.backing, compound.backing);
  assert.deepEqual(triplet.changes.map(c => c.notes?.chords), [[60, 62, 67], [60, 65, 67], undefined]);

  const middle = xml(chord('repeat', 'C', 'major') + rest(2)
    + '<attributes><divisions>12</divisions></attributes><forward><duration>4</duration></forward>'
    + '<barline location="middle"><repeat direction="backward"/></barline>'
    + chord('after', 'C', 'major') + rest(40));
  const mid = await page.evaluate(score => proof.project(score, 120), middle);
  assert.deepEqual(mid.roadmap.segments.map(s => [s.from.beat, s.to.beat]), [['0', '2/3'], ['0', '4']]);
  assert.deepEqual(mid.changes.map(c => c.event.position.beat), ['0', '2/3']);
  const repeated = mid.backing.filter(a => a.midi === 60);
  assert.equal(repeated.length, 2, 'restart once for the repeated visit with the same chord');
  near(repeated[0].soundEndSeconds, 1 / 3);
  near(repeated[1].startSeconds, 1 / 3);
  near(repeated[1].soundEndSeconds, 7 / 3);
  const fixture = await readFile(new URL('./harmony-timing.musicxml', import.meta.url), 'utf8');
  const negative = await page.evaluate(score => proof.project(score),
    fixture.replace(/(<harmony id="same-slash".*?)(<\/harmony>)/, '$1<offset>-63</offset>$2'));
  assert.deepEqual(negative.changes.find(c => c.event.id === 'same-slash').event.position, { bar: 0, beat: '3/4' });
  const across = await page.evaluate(score => proof.project(score),
    fixture.replace(/<harmony id="unsupported".*?<\/harmony>/, ''));
  assert.deepEqual(across.backing.filter(a => a.midi === 59 && a.startSeconds === 6).map(a => a.soundEndSeconds), [11.5]);
  const seventh = await page.evaluate(score => proof.project(score), xml(
    chord('add-seven', 'C', 'major').replace('</harmony>',
      '<degree><degree-value>7</degree-value><degree-alter>0</degree-alter><degree-type>add</degree-type></degree></harmony>') + rest(24)));
  assert.deepEqual(seventh.changes[0].notes.chords, [60, 64, 67, 70]);
  console.log('Harmony positions, visits, pitches, tempo and seek remainder passed:', marked.map(v => [v.id, v.occurrence, v.startSeconds]));
}

async function nativeSeek(page) {
  await page.evaluate(() => { proof.render({ reference: true }); proof.seek(.7); });
  await page.waitForFunction(() => document.querySelector('#n_reference-1-0 .notehead'));
  const alignment = await page.evaluate(() => {
    const stack = document.querySelector('#n_reference-1-0 .notehead').getBoundingClientRect();
    const note = document.querySelector('#triplet-anchor .notehead').getBoundingClientRect();
    return { delta: stack.left - note.left, below: stack.top > note.bottom };
  });
  assert.ok(Math.abs(alignment.delta) < 1 && alignment.below, JSON.stringify(alignment));

  await page.evaluate(async () => { proof.seek(15.2); await proof.play(); });
  await page.waitForFunction(() => proof.seconds() > 16 && proof.attacks.length >= 14);
  const across = await page.evaluate(() => ({ attacks: proof.attacks, starts: proof.starts }));
  const first = across.attacks[0].time;
  assert.deepEqual(across.attacks.slice(0, 5).map(a => a.note), [55, 59, 62, 65, 43]);
  across.attacks.slice(0, 5).forEach(a => near(a.duration, .3, 'G7 seek into first ending'));
  across.starts.slice(0, 5).forEach(s => near(s.stops[0], first + .3, 'native release on repeat'));
  assert.deepEqual(across.attacks.slice(5, 9).map(a => a.note), [60, 65, 69, 36]);
  across.attacks.slice(5, 9).forEach(a => near(a.time - first, .3));
  await page.evaluate(() => {
    proof.seek(2.9);
  });
  await page.waitForFunction(count => proof.attacks.length >= count + 6 && proof.seconds() > 3, across.attacks.length);
  const oldHeld = across.attacks.findIndex(a => a.note === 65 && a.time > first + .31);
  assert.ok(oldHeld >= 0);
  const backward = await page.evaluate(({ count, oldHeld }) => ({
    attacks: proof.attacks.slice(count), stops: proof.starts[oldHeld].stops,
  }), { count: across.attacks.length, oldHeld });
  assert.deepEqual(backward.attacks.slice(0, 6).map(a => a.note), [72, 65, 68, 72, 74, 41]);
  backward.attacks.slice(1, 6).forEach(a => near(a.duration, 1.1));
  assert.ok(backward.stops.length >= 2 && backward.stops[1] < backward.stops[0], 'old held voice released on backward seek');
  const stopped = await page.evaluate(() => { proof.stop(); return proof.context.currentTime; });
  await page.waitForFunction(end => proof.captured() >= end + .35, stopped);
  const release = await page.evaluate(t => proof.rms(t + .15, t + .35), stopped);
  silent(release, 'backward seek then stop');
  assert.equal(await page.evaluate(() => proof.seconds()), 0);
  console.log('Native repeat/seek:', { alignment, firstEndingRemainder: .3, backwardRemainder: 1.1, release });
}

async function lateBacking(page) {
  await page.evaluate(async () => {
    await proof.arm();
    const interval = window.setInterval;
    window.setInterval = (fn, delay, ...args) => interval(fn, delay === 50 ? 1850 : delay, ...args);
    try {
      proof.seek(5.05);
      await proof.play();
    } finally {
      window.setInterval = interval;
    }
  });
  await page.waitForFunction(() => proof.seconds() > 7.2);
  const signal = await page.evaluate(() => ({
    notes: proof.attacks.map(a => a.note),
    db: proof.rms(proof.attacks[0].time + 1.85, proof.attacks[0].time + 2.05),
  }));
  assert.deepEqual(signal.notes, [55, 60, 64, 43], 'expired backing must stay silent after a late scheduler wake-up');
  silent(signal.db, 'after a late scheduler wake-up');
  console.log('Late scheduler skipped expired F/G and Bdim:', signal);
}

const bassPack = '**/fluidr3/acoustic_bass.json';
async function missingPack(page) {
  await page.route(bassPack, route => route.fulfill({ status: 404, body: '' }));
  const warnings = [];
  page.on('console', msg => { if (msg.type() === 'warning') warnings.push(msg.text()); });
  await page.evaluate(async () => {
    proof.render({ muteMelody: false });
    proof.seek(2.9);
    await proof.play();
  });
  await page.waitForFunction(() => proof.captured() > proof.attacks[0]?.time + .55);
  const { attacks, db } = await page.evaluate(() => ({
    attacks: proof.attacks.filter(a => a.time === proof.attacks[0].time),
    db: proof.rms(proof.attacks[0].time + .1, proof.attacks[0].time + .4),
  }));
  assert.ok(warnings.some(text => text.startsWith('Could not load backing:bass:')), JSON.stringify(warnings));
  assert.deepEqual(attacks.map(a => a.note), [72, 65, 68, 72, 74]);
  assert.equal(new Set(attacks.map(a => a.track)).size, 2);
  audible(db, 'melody and piano with bass pack missing');
  for (const [label, mix] of [['melody', { muteMelody: false, muteChords: true }], ['piano', { muteMelody: true, muteChords: false }]]) {
    const t = await page.evaluate(options => { proof.render(options); proof.seek(2.9); return proof.context.currentTime; }, mix);
    await page.waitForFunction(time => proof.captured() > time + .85, t);
    const isolated = await page.evaluate(time => proof.rms(time + .45, time + .7), t);
    audible(isolated, label + ' isolated after bass pack failure');
    console.log('Missing bass pack, isolated', label, isolated.toFixed(2), 'dBFS');
  }
  assert.deepEqual(await page.evaluate(() => proof.status.errors), []);
}

async function missingSharedPiano(page) {
  const warnings = [];
  const fallbacks = [];
  page.on('console', msg => { if (msg.type() === 'warning') warnings.push(msg.text()); });
  page.on('request', request => { if (request.url().endsWith('/TimGM6mb.sf2')) fallbacks.push(request.url()); });
  await page.route('**/fluidr3/acoustic_grand_piano.json', route => route.fulfill({ status: 404, body: '' }));
  await page.evaluate(async () => {
    proof.render({ muteMelody: false, muteBass: true });
    proof.seek(2.9);
    await proof.play();
  });
  await page.waitForFunction(() => proof.captured() > proof.attacks[0]?.time + .55);
  const result = await page.evaluate(() => ({
    attacks: proof.attacks.filter(a => a.time === proof.attacks[0].time).map(a => a.note),
    melody: proof.rms(proof.attacks[0].time + .1, proof.attacks[0].time + .4),
  }));
  assert.deepEqual(result.attacks, [41], 'only the available bass used FluidR3');
  assert.equal(fallbacks.length, 1);
  assert.ok(warnings.some(text => text.startsWith('Could not load backing:chords:')), JSON.stringify(warnings));
  audible(result.melody, 'melody using GM fallback with the shared piano pack missing');
  const t = await page.evaluate(() => {
    proof.render({ muteMelody: true, muteBass: false });
    return proof.context.currentTime;
  });
  await page.waitForFunction(time => proof.captured() > time + .35, t);
  const db = await page.evaluate(time => proof.rms(time + .15, time + .35), t);
  audible(db, 'bass isolated after the shared piano pack failure');
  console.log('Missing shared piano pack:', { fallbackMelody: result.melody, bass: db });
}

async function interruptedLoad(page, interrupt) {
  let arrived, release;
  const delayed = new Promise(resolve => { arrived = resolve; });
  const proceed = new Promise(resolve => { release = resolve; });
  await page.route(bassPack, async route => { arrived(); await proceed; await route.continue(); }, { times: 1 });
  const run = page.evaluate(async () => { proof.seek(2.9); await proof.play(); });
  await Promise.race([delayed, run.then(() => assert.fail('Expected a pending bass pack'))]);
  try {
    if (interrupt === 'pause') await page.getByRole('button', { name: 'Pause playback' }).click();
    else if (interrupt === 'reload') {
      await page.evaluate(() => proof.reload());
      await page.waitForFunction(() => proof.status.ready.length === 2);
    } else if (interrupt === 'key') await page.evaluate(() => proof.transpose(2));
    else if (interrupt === 'clock') {
      await page.evaluate(() => proof.useClock());
      await page.waitForFunction(() => !document.querySelector('.play-button'));
    } else await page.evaluate(() => proof.stop());
  } finally {
    release();
  }
  await run;
  const settled = await page.evaluate(() => proof.context.currentTime);
  await page.waitForFunction(end => proof.captured() > end + .45, settled);
  const state = await page.evaluate(t => ({
    attacks: proof.attacks.length, starts: proof.starts.length, play: proof.status.play,
    db: proof.rms(t + .15, t + .4),
  }), settled);
  assert.equal(state.attacks, 0, `Stale attack after ${interrupt}`);
  assert.equal(state.starts, 0, `Stale buffer source after ${interrupt}`);
  assert.equal(state.play, 0);
  silent(state.db, `Late output after ${interrupt}`);
  if (interrupt === 'key') {
    await page.evaluate(async () => { proof.seek(2.9); await proof.play(); });
    await page.waitForFunction(() => proof.attacks.length >= 6);
    assert.deepEqual(await page.evaluate(() => proof.attacks.slice(0, 6).map(a => a.note)), [74, 55, 58, 62, 64, 43]);
  }
  console.log('Delayed bass,', interrupt, state);
}

async function replacePendingSeek(page) {
  let arrived, release;
  const delayed = new Promise(resolve => { arrived = resolve; });
  const proceed = new Promise(resolve => { release = resolve; });
  await page.route(bassPack, async route => { arrived(); await proceed; await route.continue(); }, { times: 1 });
  const run = page.evaluate(async () => { proof.seek(15.2); await proof.play(); });
  await Promise.race([delayed, run.then(() => assert.fail('Expected a pending bass pack'))]);
  try {
    await page.evaluate(() => proof.seek(2.9));
  } finally {
    release();
  }
  await run;
  await page.waitForFunction(() => proof.seconds() > 3.1 && proof.attacks.length >= 6);
  const attacks = await page.evaluate(() => proof.attacks);
  assert.deepEqual(attacks.map(a => a.note), [72, 65, 68, 72, 74, 41], 'only the replacement run attacks while the new hold is active');
  attacks.slice(1).forEach(a => near(a.duration, 1.1));
  console.log('Delayed bass, replacement seek:', attacks.map(a => a.note));
}

async function externalClock(page) {
  const requests = [];
  page.on('request', request => { if (request.url().includes('/fluidr3/')) requests.push(request.url()); });
  await page.evaluate(() => { proof.useClock(); proof.render({ reference: true }); });
  await page.waitForFunction(() => document.querySelector('#n_reference-1-0'));
  await page.evaluate(async () => { proof.clockEvent('play', 17.6); await proof.playReader(); });
  await page.waitForFunction(() => document.querySelector('#tie-start')?.classList.contains('is-playing'));
  await page.evaluate(() => { proof.clockEvent('seek', .7); proof.seek(5); });
  await page.waitForFunction(() => document.querySelector('#triplet-anchor')?.classList.contains('is-playing'));
  const state = await page.evaluate(() => ({
    attacks: proof.attacks.length, starts: proof.starts.length, seeks: proof.status.seeks,
    cursor: document.querySelector('.reader-note.is-playing')?.id, time: proof.seconds(),
  }));
  assert.deepEqual(state, { attacks: 0, starts: 0, seeks: [5], cursor: 'triplet-anchor', time: .7 });
  assert.deepEqual(requests, []);
  console.log('External clock backwards from the second pass:', state);
}

async function withReader(browser, port, check, role = 'timing') {
  const page = await browser.newPage({ viewport: { width: 1280, height: 820 }, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  try {
    await page.goto(`http://127.0.0.1:${port}/validation/harmony.html?${role}`);
    await page.waitForFunction(() => window.proof?.status.ready.length);
    await check(page);
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

export async function checkHarmonyTiming(browser, port) {
  const exercise = check => withReader(browser, port, check);
  await exercise(projection);
  await exercise(page => interruptedLoad(page, 'stop'));
  await exercise(nativeSeek);
  await exercise(lateBacking);
  await exercise(missingPack);
  await exercise(missingSharedPiano);
  await exercise(externalClock);
  await exercise(replacePendingSeek);
  for (const reason of ['pause', 'reload', 'key', 'clock']) await exercise(page => interruptedLoad(page, reason));
}

export async function checkHarmonyTransport(browser, port) {
  await withReader(browser, port, checkMeasureSeek, 'transport');
  await withReader(browser, port, checkForwardHolds);
}
