import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { startVite } from './lib/ports.mjs';
import { checkHarmonyTiming, checkHarmonyTransport } from './harmony-timing.mjs';
import { checkCardPlayback, checkReaderRoles } from './harmony-reader.mjs';
import { checkChordsTab } from './harmony-tab.mjs';
import { checkPartRoles } from './harmony-roles.mjs';

const { port, server } = await startVite();
const browser = await chromium.launch({ args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const close = (a, b) => Math.abs(a - b) < 1e-6;
const audible = (db, label) => assert.ok(db > -60, `${label}: missing audio (${db} dBFS)`);
const silent = (db, label) => assert.ok(db < -80, `${label}: expected silence (${db} dBFS)`);

async function checkImports(page) {
  const { direct, events, retained, eventParts, dense, bars } = await page.evaluate(() => proof.compareImports());
  assert.deepEqual(events, direct);
  assert.deepEqual(events.map(({ staffId, position: { bar, beat }, kind, root }) => [staffId, bar, beat, kind, root.step]), [
    ['P1-1', 1, '0', 'major', 'C'], ['P1-1', 3, '0', 'major', 'C'],
    ['P1-1', 3, '2', 'dominant', 'G'], ['P1-1', 4, '0', 'none', 'C'],
  ]);
  assert.equal(events[2].id, 'change');
  assert.deepEqual(events.map(event => event.symbol), ['C', 'C', 'G7', 'N.C.']);
  assert.equal(new Set(events.map(event => event.id)).size, 4);
  assert.equal(retained, true);
  assert.deepEqual(eventParts, ['P1-1']);
  assert.deepEqual(bars, [1, 4, 4, 4, 4]);
  assert.equal(dense, 8004);
  const batches = await page.evaluate(() => window.batches);
  assert.deepEqual(batches, [[4, 'done'], [4, 'done'], [8000, 4, 'done']]);
  console.log('MusicXML worker matches direct import. Harmony before done:', batches);
}

async function checkView(page, visible) {
  const view = await page.evaluate(() => {
    const all = (node, selector) => [...node.querySelectorAll(selector)];
    const active = document.querySelector('.reader-note.is-playing');
    const line = document.querySelector('.playback-line')?.getBoundingClientRect();
    const anchor = active?.querySelector('.notehead')?.getBoundingClientRect();
    const stacks = all(document, 'g.chord').map(chord => {
      const staff = chord.closest('g.staff');
      const measure = staff.closest('g.measure');
      const box = chord.getBoundingClientRect();
      const system = chord.closest('.score-system').getBoundingClientRect();
      const melody = measure.querySelector('g.staff').getBoundingClientRect();
      const notes = all(chord, 'g.note');
      const heads = all(chord, '.notehead').map(head => head.getBoundingClientRect());
      return {
        pitches: notes.map(n => n.dataset.pname + n.dataset.oct).sort(),
        bar: all(document, 'g.measure').indexOf(measure), staff: staff.dataset.n,
        below: box.top > melody.bottom, inside: box.top >= system.top && box.bottom <= system.bottom
          && box.left >= system.left && box.right <= system.right,
        bounds: [box.x, box.y, box.width, box.height].map(Math.round),
        stacked: heads.length === notes.length && heads.every(h => h.width > 0 && h.height > 0 && Math.abs(h.x - heads[0].x) < 1)
          && new Set(heads.map(h => Math.round(h.y))).size === notes.length,
      };
    });
    return { stacks, label: document.querySelector('g.label')?.textContent.trim(), counts: all(document, 'g.staff').length,
      id: active?.dataset.noteId, cursor: line && anchor && Math.abs(line.left - anchor.left - anchor.width / 2),
      played: proof.status.play, stopped: proof.status.stop, seconds: proof.seconds(), attacks: proof.attacks.length };
  });
  assert.equal(view.counts, visible ? 10 : 5);
  assert.equal(view.id, 'P1-1-1-0');
  assert.ok(Number.isFinite(view.cursor) && view.cursor < 3, 'cursor on melody: ' + JSON.stringify(view));
  assert.equal(view.played, 1);
  assert.equal(view.stopped, 0);
  assert.equal(view.attacks, 5, 'one melody and four backing attacks during C');
  assert.deepEqual(view.stacks.map(s => [s.bar, s.staff, s.pitches]), visible
    ? [[1, '2', ['c4', 'e4', 'g4']], [3, '2', ['b3', 'd4', 'f4', 'g3']]] : []);
  if (visible) {
    assert.equal(view.label, 'Chord reference');
    for (const stack of view.stacks) assert.ok(stack.stacked && stack.below && stack.inside, JSON.stringify(stack));
  }
  console.log('Reference', visible, 'at', view.seconds.toFixed(2), 'cursor', view.id, 'bounds', view.stacks.map(s => s.bounds));
  return view.seconds;
}

async function toggleDuringHold(page) {
  let previous = await checkView(page, false);
  for (const reference of [true, false, true]) {
    const before = await page.evaluate(reference => {
      const before = proof.status.renders;
      proof.render({ reference });
      return before;
    }, reference);
    await page.waitForFunction(before => proof.status.renders > before && !document.querySelector('.is-painting')
      && document.querySelector('.playback-line') && document.querySelector('.reader-note.is-playing'), before);
    const current = await checkView(page, reference);
    assert.ok(current > previous && current < 4, 'uninterrupted playback on D5');
    previous = current;
  }
  await page.waitForFunction(() => proof.seconds() > 4.5);
  await page.evaluate(() => proof.render({ muteChords: true, muteBass: true }));
  await page.waitForFunction(() => proof.seconds() > 5.1);
  const muted = await page.evaluate(() => {
    const now = proof.context.currentTime;
    return { db: proof.rms(now - .3, now - .1), stacks: document.querySelectorAll('g.chord').length };
  });
  assert.equal(muted.stacks, 2);
  silent(muted.db, 'both muted with reference visible');
  console.log('Both muted', muted);
  await page.evaluate(() => proof.render({ muteChords: false, muteBass: false }));
}

async function exercise(role) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 820 }, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  if (role === 'together') await page.addInitScript(() => {
    window.batches = [];
    window.Worker = class extends Worker {
      constructor(...args) {
        super(...args);
        const batch = [];
        this.addEventListener('message', ({ data }) => {
          if (data.kind === 'harmony') batch.push(data.events.length);
          if (data.kind === 'done') window.batches.push([...batch, 'done']);
        });
      }
    };
  });
  await page.goto(`http://127.0.0.1:${port}/validation/harmony.html?${role}`);
  await page.waitForFunction(() => window.proof?.status.ready.length > 0);
  if (role === 'together') await checkImports(page);
  await page.evaluate(() => proof.play());
  await page.waitForFunction(() => proof.seconds() > 1.1 && proof.attacks.length > 0);
  const pickup = await page.evaluate(() => proof.attacks[0].time - proof.status.start);
  assert.ok(Math.abs(pickup - (role === 'disabled' ? 2 : .8)) < .02, 'first attack after one beat: ' + pickup);
  if (role === 'together') await toggleDuringHold(page);
  await page.waitForFunction(() => proof.captured() > proof.attacks[0]?.time + 10.2);
  const { attacks, starts, status, levels, rate } = await page.evaluate(() => {
    const time = proof.attacks[0].time;
    const rms = (a, b) => proof.rms(time + a, time + b);
    return { attacks: proof.attacks, starts: proof.starts, status: proof.status, rate: proof.context.sampleRate,
      levels: { pickup: rms(-.65, -.1), early: rms(.1, .7), late: rms(7, 7.8), change: rms(8.1, 9.4), release: rms(9.75, 10.15) } };
  });
  assert.deepEqual([...errors, ...status.errors], []);
  assert.deepEqual(status.ready.map(info => info.parts.map(p => p.id)), [['P1-1']]);
  assert.deepEqual([status.play, status.stop], [1, 0]);
  assert.deepEqual(starts.map(s => s.time), attacks.map(a => a.time));
  assert.equal(attacks[0].note, 74);
  assert.equal(starts[0].loop, false);
  silent(levels.pickup, 'pickup');
  audible(levels.early, role + ' attack');
  silent(levels.release, role + ' 150 ms after release');
  console.log(role, rate, 'Hz, post-compressor dBFS', Object.fromEntries(Object.entries(levels).map(([key, db]) => [key, db.toFixed(2)])));
  if (role === 'disabled') {
    assert.equal(attacks.length, 1);
    assert.ok(close(attacks[0].duration, 8));
    silent(levels.late, 'ordinary piano decays');
    assert.equal(await page.locator('g.staff').count(), 5);
    return;
  }
  audible(levels.late, role + ' sustain');
  audible(levels.change, role + ' G7');
  assert.ok(Math.abs(levels.late - levels.early) < 40);
  assert.equal(attacks[0].gain, 0);
  const backing = attacks.slice(1);
  assert.deepEqual(backing.map(a => a.note), [60, 64, 67, 36, 55, 59, 62, 65, 43], 'one attack per backing pitch');
  assert.equal(new Set(attacks.map(a => a.track)).size, 3);
  for (const [i, a] of backing.entries()) {
    const bass = a.note < 50;
    assert.equal(a.pack, bass ? 'acoustic_bass' : 'acoustic_grand_piano');
    assert.equal(a.track, bass ? backing[3].track : backing[0].track);
    assert.ok(close(a.gain, (bass ? role === 'piano' : role === 'bass') ? 0 : .8 / Math.sqrt(3)));
    assert.ok(close(a.time - attacks[0].time, i < 4 ? 0 : 8) && close(a.duration, i < 4 ? 8 : 1.6));
  }
  const loops = starts.filter(s => s.loop);
  assert.equal(loops.length, 4);
  const steps = loops.flatMap(loop => loop.seams.map(({ step, local }) => step / local));
  for (const loop of loops) assert.ok(loop.loopStart > .25 && loop.loopEnd > loop.loopStart);
  assert.ok(steps.length >= 4 && Math.max(...steps) < 1.2, 'loop join step vs adjacent waveform: ' + steps);
  console.log(role, 'attacks C=4 G7=5, largest seam step / nearby peak', Math.max(...steps).toFixed(3));
}

try {
  console.log('Chromium', browser.version());
  if (process.env.CHORD_TAB_ONLY) {
    await checkChordsTab(browser, port, process.env.CHORD_TAB_ONLY === '1' ? '' : process.env.CHORD_TAB_ONLY);
  } else {
    await checkHarmonyTiming(browser, port);
    await Promise.all(['together', 'piano', 'bass', 'disabled'].map(exercise));
    await Promise.all(browser.contexts().map(context => context.close()));
    await checkHarmonyTransport(browser, port);
    await checkPartRoles(browser, port);
    await checkReaderRoles(browser, port);
    await checkCardPlayback(browser, port);
    await checkChordsTab(browser, port);
  }
} finally {
  await browser.close();
  server.kill();
}
