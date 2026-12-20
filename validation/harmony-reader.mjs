import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { zipSync, strToU8 } from 'fflate';
import { bundle as cardBundle, choice, corpus, identity as cardIdentity, source as cardXml, synthetic } from './fixtures/harmony/card-vectors.mjs';

const fixture = name => readFile(new URL('./fixtures/' + name + '.musicxml', import.meta.url), 'utf8');
const identity = { arrangement: 'ensemble', edition: 'concert', revision: '1' };
const accompaniment = { staffId: 'P1-1', generate: ['chords', 'bass'], reference: true };
const combined = { ...identity, accompaniment };
const bind = parts => ({ version: 1, parts });
const student = staff => ({ targets: [{ partId: 'P1', staff }] });
const mixerRow = id => '.mixer-track[data-track-id="' + id + '"]';
const enable = (page, partRoles) => page.evaluate(partRoles => reader.render({ partRoles }), partRoles);
const mix = page => page.evaluate(() => reader.mix);
const record = page => page.evaluate(async () => (await reader.record()).parts);
const rows = page => page.locator('.mixer-track').evaluateAll(rows => rows.map(row => row.dataset.trackId));
const openMixer = page => page.locator('.mixer-trigger:visible').click();
const closeMixer = page => page.getByRole('button', { name: 'Close track mixer' }).click();
const mute = (page, id) => page.locator(mixerRow(id) + ' .mixer-mute').click();

async function volume(page, id, value) {
  await page.locator(mixerRow(id) + ' input').evaluate((el, value) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, value);
}

export async function readerPage(browser, port, props, run, init, setup) {
  const { viewport = { width: 1280, height: 820 }, ...input } = props;
  const page = await browser.newPage({ viewport, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  if (init) await page.addInitScript(init);
  if (setup) await setup(page);
  if (props.chunkBudget) await page.addInitScript(budget =>
    localStorage.setItem('scoreflow-chunking', JSON.stringify({ force: true, budget })), props.chunkBudget);
  const load = async patch => {
    await page.goto('http://127.0.0.1:' + port + '/validation/harmony-reader.html');
    await page.waitForFunction(() => window.reader);
    await page.evaluate(props => reader.render(props), { ...input, ...patch });
    await page.waitForFunction(() => reader.state.ready.length && !document.querySelector('.is-painting'));
  };
  try {
    await load({});
    const result = await run(page, load);
    assert.deepEqual([...errors, ...await page.evaluate(() => reader.state.errors)], []);
    return result;
  } catch (error) {
    console.error(errors, await page.evaluate(() => ({ state: window.reader?.state, mix: window.reader?.mix,
      text: document.body.innerText.slice(0, 550), staves: [...document.querySelectorAll('g.staff')].map(s => s.dataset.n),
      playing: document.querySelector('.is-playing')?.dataset.noteId, attacks: window.reader?.attacks })));
    throw error;
  } finally { await page.close(); }
}

async function view(page, staves, note) {
  await page.waitForFunction(({ staves, note }) => {
    const ids = [...document.querySelectorAll('g.staff')].map(staff => Number(staff.dataset.n));
    const active = [...document.querySelectorAll('.reader-note.is-playing')].map(n => n.dataset.noteId);
    const line = document.querySelector('.playback-line');
    return !document.querySelector('.is-painting') && String(ids) === String(staves)
      && (note === undefined || (note === null ? !line && !active.length : line && active.length === 1 && active[0].startsWith(note)));
  }, { staves, note });
}

async function print(page, expected) {
  await page.getByRole('button', { name: 'Export PDF' }).click();
  if (!expected.length) {
    await page.getByText('No printable staff', { exact: true }).waitFor();
    assert.ok(await page.locator('.pdf-save').isDisabled());
    await page.locator('.pdf-cancel').click();
    return;
  }
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('.pdf-save').click()]);
  const text = execFileSync('pdftotext', [await download.path(), '-'], { encoding: 'utf8', stdio: 'pipe' });
  const result = await page.evaluate(() => reader.pages.at(-1));
  assert.deepEqual(result.staves.map(Number), expected, 'PDF staff membership excludes every nonprinting staff');
  assert.doesNotMatch(result.text + text, /\[(GUIDE|REF|ACC)\]/i);
  return text;
}

async function ensemble() {
  const words = ['Upper', 'Lower', 'Tutor', 'Chart'];
  return (await fixture('harmony/part-roles')).replace('<beats>4', '<beats>8').replaceAll('<duration>4', '<duration>8')
    .replaceAll('<type>whole', '<type>breve').replaceAll('</note>', () => '<lyric><text>' + words.shift() + '</text></lyric></note>')
    .replace('<part-name>Chord Reference', '<part-name>Chord Reference [REF]');
}

export async function checkPrint(browser, port) {
  const bindings = bind({ P1: { staves: { 1: { print: false }, 2: { print: true, mixer: false } } }, P3: { print: false } });
  const partRoles = { ...combined, bindings };
  await readerPage(browser, port, { musicXml: await ensemble(), partRoles, clock: true }, async page => {
    await view(page, [1, 4]);
    await page.waitForFunction(() => reader.schedule);
    assert.deepEqual(await page.evaluate(() => reader.schedule.events.map(e => e.id)), ['A-B-1', 'P1-1', 'P1-2', 'backing:bass']);
    await openMixer(page);
    assert.deepEqual(await rows(page), ['P1-1', 'A-B-1', 'backing:bass']);
    await closeMixer(page);
    await page.evaluate(() => reader.play());
    const output = await print(page, [2]);
    assert.match(output, /Lower/);
    assert.doesNotMatch(output, /Upper|Tutor|Chart/);
    await view(page, [1, 4], 'P1-1-');
    await enable(page, { ...combined, bindings: bind({ P1: { visible: false, print: false } }) });
    await view(page, [4], null);
    await enable(page, { ...combined, bindings: bind({ P1: { visible: false, print: false }, P3: { visible: false, print: false } }) });
    await view(page, [], null);
    await page.getByText('No visible staves.').waitFor();
    const before = await page.evaluate(() => reader.pages.length);
    await print(page, []);
    assert.equal(await page.evaluate(() => reader.pages.length), before);
    assert.ok((await mix(page)).diagnostics.some(d => d.target === 'print'));
    await enable(page, combined);
    await view(page, [1, 4], 'P1-1-');
    assert.equal(await page.evaluate(() => reader.starts.length), 0);
    console.log('PDF contains only hidden LH (Lower), screen RH and reference. Reference-only, empty and restored views passed.');
  });
}

export async function checkMirror(browser, port) {
  const musicXml = (await fixture('guitar-tab-staves')).replaceAll('P1', 'A-B');
  const partRoles = { ...identity, bindings: bind({ 'A-B': { role: 'melody' } }) };
  await readerPage(browser, port, { musicXml, partRoles, chrome: 'minimal' }, async page => {
    const parts = await page.evaluate(() => reader.state.ready[0].parts);
    assert.deepEqual(parts.map(p => [p.id, p.partId, p.staff, p.sourcePart]), [['A-B-1', 'A-B', 1, 1]]);
    await page.evaluate(id => reader.render({ settings: { tabView: 'both', bpm: 30, tabInstruments: { [id]: 'guitar' } } }), parts[0].id);
    await page.waitForFunction(() => document.querySelectorAll('g.staff').length === 8 && !document.querySelector('.is-painting'));
    await page.evaluate(() => reader.play());
    const result = await page.evaluate(() => ({ attacks: reader.attacks, starts: reader.starts, events: reader.schedule.events }));
    assert.equal(result.attacks.length, 5, 'notation plus mirrored TAB must attack each of the five pitches once');
    assert.equal(result.starts.length, 5);
    assert.equal(result.events.filter(e => e.startSeconds === 0).length, 5);
    assert.deepEqual([...new Set(result.events.map(e => e.id))], [parts[0].id]);
    assert.equal(new Set(result.attacks.map(a => a.note)).size, 5);
    console.log('Both view using onReady ID', parts[0].id, 'initial attacks', result.attacks.map(a => a.note));
  });
}

export async function checkPractice(browser, port) {
  for (const chrome of ['minimal', 'full']) for (const clock of [true, false]) {
    const partRoles = chrome === 'full' ? combined : identity;
    const ids = ['P1-1', 'P1-2', 'A-B-1'];
    if (partRoles.accompaniment) ids.push('backing:bass');
    const props = { musicXml: await ensemble(), partRoles, clock, chrome };
    await readerPage(browser, port, props, async page => {
      await view(page, [1, 4]);
      await page.waitForFunction(() => reader.schedule);
      const initial = await page.evaluate(() => ({ ready: reader.state.ready[0], schedule: reader.schedule, mix: reader.mix }));
      assert.deepEqual(initial.ready.parts.map(p => [p.id, p.name, p.partId, p.staff]), [
        ['P1-1', 'Piano', 'P1', 1], ['P1-2', 'Piano · 2', 'P1', 2], ['A-B-1', 'Teacher', 'A-B', 1],
        ['P3-1', 'Chord Reference', 'P3', 1],
      ]);
      assert.deepEqual(initial.schedule.events.map(e => e.id).sort(), [...ids].sort());
      assert.ok(initial.schedule.events.every(e => e.key === initial.mix.tracks.find(t => t.id === e.id).key));
      assert.equal(initial.mix.reference, false);
      assert.equal(initial.mix.tracks[2].mute, true);
      await openMixer(page);
      assert.deepEqual(await rows(page), ids);
      assert.doesNotMatch(await page.locator('.pepperscore').ariaSnapshot(), /\[(GUIDE|REF|ACC)\]/i);
      await volume(page, 'P1-2', 35);
      if (partRoles.accompaniment) await volume(page, 'backing:bass', 45);
      await closeMixer(page);
      await page.evaluate(() => reader.play());
      await view(page, [1, 4], 'P1-1-');
      const first = await page.evaluate(() => reader.attacks);
      assert.equal(first.length, clock ? 0 : ids.length);
      if (!clock) {
        assert.equal(first.find(a => a.note === 64).gain, 0, 'guide starts silent');
        assert.ok(first.every(a => a.note !== 67), 'no native reference attacks');
      }
      await enable(page, { ...partRoles, practice: student(2) });
      await view(page, [2, 4], 'P1-2-');
      await openMixer(page);
      assert.deepEqual(await rows(page), ids);
      await mute(page, 'A-B-1');
      await volume(page, 'A-B-1', 50);
      await mute(page, 'P1-1');
      await closeMixer(page);
      assert.equal(await page.evaluate(() => reader.attacks.length), first.length);
      await page.evaluate(() => reader.handle.seek(.6));
      if (!clock) await page.waitForFunction(n => reader.attacks.length >= n * 2, ids.length);
      await view(page, [2, 4], 'P1-2-');
      if (chrome === 'full') assert.match(await print(page, [2]), /Lower/);
      await enable(page, { ...partRoles, practice: student(1) });
      await view(page, [1, 4], 'P1-1-');
      await enable(page, { ...partRoles, practice: student(2) });
      await view(page, [2, 4], 'P1-2-');
      await enable(page, partRoles);
      await view(page, [1, 4], 'P1-1-');
      const end = await page.evaluate(() => ({ state: reader.state, attacks: reader.attacks, starts: reader.starts.length,
        gains: reader.gains(), mix: reader.mix, schedules: reader.schedules.length, requests: reader.requests }));
      assert.deepEqual(end.state.seeks, clock ? [.6] : []);
      assert.deepEqual([end.state.plays, end.state.stops], [clock ? 0 : 1, 0]);
      assert.equal(end.attacks.length, first.length * 2, 'one attack per authored or generated voice at play and seek only');
      assert.equal(end.starts, end.attacks.length);
      assert.equal(end.schedules, 1, 'mix and practice changes keep the playing schedule');
      assert.deepEqual(end.mix.tracks.map(t => t.key), initial.mix.tracks.map(t => t.key));
      assert.ok(end.requests.every(e => e.key === end.mix.tracks.find(t => t.id === e.id).key));
      const gains = [100, 35, 50, 100];
      if (partRoles.accompaniment) gains.push(45);
      assert.deepEqual(end.mix.tracks.map(t => t.gain), gains);
      assert.deepEqual(end.mix.tracks.slice(0, 4).map(t => t.mute), [true, false, false, true]);
      if (!clock) {
        const scale = .8 / Math.sqrt(ids.length);
        assert.deepEqual(end.gains.map(g => Math.round(g * 100 / scale)).sort(), [0, 35, 50, ...gains.slice(4)].sort());
      }
      console.log(chrome, clock ? 'external' : 'native', 'LH, seek, RH, LH, exit. Attacks:', end.attacks.length, 'gains:', gains);
    });
  }
}

function choir() {
  const names = ['Soprano [ACC]', 'Bass Solo [ACC]', 'Student', 'Player [ACC]'];
  const list = names.map((name, i) => '<score-part id="P' + (i + 1) + '"><part-name>' + name + '</part-name></score-part>');
  const parts = names.map((_, i) => '<part id="P' + (i + 1) + '"><measure number="1"><attributes><divisions>1</divisions>'
    + '<time><beats>4</beats><beat-type>4</beat-type></time></attributes><note><pitch><step>C</step><octave>4</octave></pitch>'
    + '<duration>4</duration><type>whole</type></note></measure></part>');
  return '<score-partwise version="4.0"><part-list>' + list.join('') + '</part-list>' + parts.join('') + '</score-partwise>';
}

async function violin(page, id) {
  await page.locator(mixerRow(id) + ' .mixer-voice-button').click();
  await page.locator('.instrument-family-filters').getByText('Strings', { exact: true }).click();
  await page.locator('.instrument-picker-grid').getByText('Violin', { exact: true }).click();
}

export async function checkPersistence(browser, port) {
  const props = { musicXml: choir(), persist: 'roles-test', settings: { instruments: { 'P4-1': 'flute' } }, partRoles: false };
  await readerPage(browser, port, props, async (page, load) => {
    const baseline = await record(page);
    assert.deepEqual(Object.values(baseline).map(p => p.instrument), ['piano', 'bassguitar', 'piano', 'piano']);
    assert.equal(baseline['P4-1'].switch.instrument, 'flute');
    await openMixer(page);
    await volume(page, 'P1-1', 65);
    await page.locator(mixerRow('P1-1') + ' .mixer-visibility-button').click();
    await closeMixer(page);
    await view(page, [2, 3, 4]);
    const saved = await record(page);
    assert.equal(saved['P1-1'].visible, false);
    assert.equal(saved['P1-1'].volume, 65);
    await load({ partRoles: identity });
    await view(page, [3]);
    assert.deepEqual((await mix(page)).tracks.map(t => t.instrument), ['microphone', 'microphone', 'piano', 'flute']);
    assert.deepEqual(await record(page), saved);
    await openMixer(page);
    await volume(page, 'P1-1', 55);
    await page.locator(mixerRow('P2-1') + ' .mixer-visibility-button').click();
    await view(page, [2, 3]);
    await enable(page, { ...identity, practice: { targets: [{ partId: 'P3' }] } });
    await view(page, [3]);
    await volume(page, 'P3-1', 30);
    assert.deepEqual(await record(page), saved);
    await enable(page, identity);
    await view(page, [2, 3]);
    assert.deepEqual((await mix(page)).tracks.map(t => t.gain), [55, 100, 30, 100]);
    assert.deepEqual(await record(page), saved);
    await closeMixer(page);
    const pending = await page.evaluate(async () => {
      const { readerStorage } = await import('/packages/pepperscore/src/lib/storage.ts');
      const db = readerStorage('roles-test').scoreDb;
      const write = db.write;
      return new Promise(resolve => {
        db.write = state => {
          db.write = write;
          write(state);
          window.dispatchEvent(new PageTransitionEvent('pagehide'));
          const key = 'roles-test-pending-v2:' + state.source.sha256;
          resolve(JSON.parse(localStorage.getItem(key))?.state.parts);
        };
        reader.handle.setPitchColours(true);
      });
    });
    assert.deepEqual(pending, saved, 'pagehide writes the full raw baseline');
    await load({});
    await view(page, [2, 3, 4]);
    assert.deepEqual(await record(page), saved);
    await enable(page, identity);
    await view(page, [3]);
    assert.deepEqual((await mix(page)).tracks.map(t => t.instrument), ['microphone', 'microphone', 'piano', 'flute']);
    await enable(page, false);
    await view(page, [2, 3, 4]);
    await openMixer(page);
    assert.match(await page.locator(mixerRow('P1-1')).innerText(), /Soprano \[ACC\]/);
    assert.equal(await page.locator(mixerRow('P1-1') + ' input').inputValue(), '65');
    assert.equal(await page.locator(mixerRow('P3-1') + ' input').inputValue(), '100');
    assert.deepEqual(await record(page), saved);
    await violin(page, 'P2-1');
    const chosen = await record(page);
    assert.equal(chosen['P2-1'].gmSoundfont, 'violin');
    await load({ partRoles: identity });
    assert.equal((await mix(page)).tracks[1].instrument, 'violin');
    await openMixer(page);
    await violin(page, 'P1-1');
    assert.equal((await mix(page)).tracks[0].instrument, 'violin');
    const edited = await record(page);
    assert.equal(edited['P1-1'].gmSoundfont, 'violin');
    await load({});
    assert.deepEqual(await record(page), edited);
    await load({ partRoles: identity, persist: 'fresh-choir' });
    assert.equal((await mix(page)).tracks[0].instrument, 'microphone');
    assert.deepEqual(await record(page), baseline);
    console.log('Fresh choir and saved parts, enabled unload, disable, reload, prior and new sound choices passed', saved);
  });
}

export async function checkBindings(browser, port) {
  const musicXml = await readFile(new URL('./harmony.musicxml', import.meta.url), 'utf8');
  const parts = { P1: { role: 'melody' } };
  const partRoles = { ...combined, bindings: bind(parts) };
  await readerPage(browser, port, { musicXml, partRoles, clock: true }, async page => {
    await page.waitForFunction(() => reader.schedule);
    await openMixer(page);
    assert.deepEqual(await rows(page), ['P1-1', 'backing:chords', 'backing:bass']);
    const status = await page.evaluate(() => reader.schedule);
    assert.deepEqual(status.harmony.map(h => h.symbol), ['C', 'C', 'G7', 'N.C.']);
    for (const [id, gain] of [['P1-1', 110], ['backing:chords', -1], ['backing:bass', 75]]) {
      await volume(page, id, gain);
      await mute(page, id);
    }
    assert.deepEqual((await mix(page)).tracks.map(t => [t.gain, t.mute]), [[100, true], [0, true], [75, true]]);
    const controlled = { ...combined, bindings: { ...bind({ P1: { ...parts.P1, gain: 0, mute: false } }),
      generated: { bass: { role: 'accompaniment', function: 'bass', gain: 15 } } } };
    await enable(page, controlled);
    await page.waitForFunction(() => reader.mix.tracks[2].gain === 15);
    await volume(page, 'backing:bass', 40);
    await mute(page, 'P1-1');
    assert.deepEqual(await page.evaluate(() => reader.requests.slice(-2).map(r => [r.id, r.edit])), [
      ['backing:bass', { gain: 40 }], ['P1-1', { mute: true }],
    ]);
    assert.deepEqual((await mix(page)).tracks.map(t => [t.gain, t.mute]), [[0, false], [0, true], [15, true]]);
    await enable(page, partRoles);
    await page.waitForFunction(() => reader.mix.tracks[2].gain === 75);
    await closeMixer(page);
    await page.evaluate(() => reader.handle.transpose(2));
    await page.waitForFunction(() => reader.schedule?.semitones === 2);
    const moved = await page.evaluate(() => reader.schedule);
    assert.deepEqual(moved.events.map(e => [e.key, e.startSeconds, e.midi]),
      status.events.map(e => [e.key, e.startSeconds, e.midi + 2]));
    await enable(page, { ...partRoles, edition: 'new' });
    await page.waitForFunction(() => reader.schedule?.edition === 'new');
    const fresh = await mix(page);
    assert.ok(fresh.tracks.every(t => !t.mute && t.gain === 100));
    assert.ok(fresh.tracks.every(t => !status.events.some(e => e.key === t.key)));
    assert.equal(await page.evaluate(() => reader.starts.length), 0);
    await enable(page, { ...partRoles, accompaniment: { ...accompaniment, staffId: 'P1' } });
    await page.waitForFunction(() => reader.mix.diagnostics.some(d => d.target === 'P1'));
    assert.equal((await mix(page)).tracks.length, 1);
    await enable(page, { ...partRoles, bindings: bind({ ...parts, unknown: { role: 'melody' } }) });
    await page.waitForFunction(() => reader.mix.diagnostics.some(d => d.target === 'unknown'));
    assert.equal((await mix(page)).tracks.length, 1);
    await enable(page, { ...identity, bindings: controlled.bindings });
    await page.waitForFunction(() => !reader.mix.diagnostics.length && !reader.mix.reference);
    assert.equal((await mix(page)).tracks.length, 1, 'generated bindings alone never request backing');
    await enable(page, false);
    await page.waitForFunction(() => reader.schedule === null && reader.mix === null);
  });
  const xml = (await ensemble()).replace(/<identification>[\s\S]*?<\/identification>/g, '')
    .replace('Teacher [GUIDE]', 'Teacher [ACC]').replace('Piano</part-name>', 'Piano [ACC]</part-name>');
  const both = { P1: { staves: { 1: { role: 'melody' }, 2: { function: 'chords' } } } };
  await readerPage(browser, port, { musicXml: xml, partRoles: { ...combined, bindings: bind(both) } }, async page => {
    await page.waitForFunction(() => reader.schedule);
    assert.ok((await mix(page)).diagnostics.some(d => d.target === 'A-B-1' && d.origin === 'generation'));
    assert.ok((await mix(page)).tracks.every(t => !t.generated));
    await enable(page, { ...combined, bindings: bind({ ...both, 'A-B': { function: 'chords' } }) });
    await page.waitForFunction(() => reader.schedule?.events.some(e => e.id === 'backing:bass'));
    await openMixer(page);
    for (const id of ['P1-2', 'A-B-1']) await mute(page, id);
    assert.deepEqual(await rows(page), ['P1-1', 'P1-2', 'A-B-1', 'backing:bass']);
    assert.equal((await mix(page)).tracks.filter(t => t.function === 'chords' && t.mute && !t.generated).length, 2);
    await closeMixer(page);
    await page.evaluate(() => reader.play());
    const attacks = await page.evaluate(() => reader.attacks);
    assert.deepEqual(attacks.map(a => a.note), [64, 64, 48, 36]);
    assert.equal(attacks.filter(a => a.gain === 0).length, 2);
  });
  console.log('Controlled and clamped mix, changed key and edition, missing and ambiguous bindings and two authored chord parts passed.');
}

export async function checkFallback(browser, port) {
  const musicXml = (await ensemble()).replace('"role":"reference"', '"role":"reference","gain":200')
    .replace('Chord Reference [REF]', 'Chart');
  await readerPage(browser, port, { musicXml, clock: true, persist: 'rejected' }, async page => {
    await view(page, [1, 2, 3, 4]);
    const original = await page.evaluate(() => reader.state.ready[0]);
    assert.equal(original.parts[2].name, 'Teacher [GUIDE]');
    assert.equal(original.parts[2].staff, undefined);
    await openMixer(page);
    await page.locator(mixerRow('P3-1') + ' .mixer-visibility-button').click();
    await closeMixer(page);
    await view(page, [1, 2, 3]);
    const saved = await record(page);
    await enable(page, { ...identity, practice: { ...student(2), printReferences: true } });
    await view(page, [2]);
    await page.waitForFunction(() => reader.schedule);
    assert.equal(await page.evaluate(() => reader.state.ready.at(-1).parts[2].name), 'Teacher');
    const state = await mix(page);
    assert.ok(state.diagnostics.some(d => d.origin === 'embedded' && d.target === 'P3'));
    assert.deepEqual(state.tracks.filter(t => t.print).map(t => t.id), ['P1-2', 'P3-1']);
    assert.deepEqual(state.tracks.filter(t => t.mixer).map(t => t.id), ['P1-1', 'P1-2', 'A-B-1']);
    assert.ok(await page.evaluate(() => reader.schedule.events.every(e => e.id !== 'P3-1')));
    assert.match(await print(page, [2, 4]), /Chart/);
    await view(page, [2]);
    assert.deepEqual(await record(page), saved);
    await enable(page, { ...identity, practice: { targets: [{ partId: 'A-B' }] } });
    await view(page, [1]);
    assert.ok((await mix(page)).diagnostics.some(d => d.origin === 'practice'));
  });

  const untagged = (await ensemble()).replace(/<identification>[\s\S]*?<\/identification>/g, '').replace(/ \[(GUIDE|REF)\]/g, '');
  await readerPage(browser, port, { musicXml: untagged, clock: true }, async page => {
    await view(page, [1, 2, 3, 4]);
    const screen = await page.locator('.score-content').ariaSnapshot();
    await enable(page, identity);
    await page.waitForFunction(() => reader.schedule);
    await view(page, [1, 2, 3, 4]);
    assert.equal(await page.locator('.score-content').ariaSnapshot(), screen);
    await openMixer(page);
    await page.locator(mixerRow('P1-2') + ' .mixer-visibility-button').click();
    await view(page, [1, 3, 4]);
    assert.equal((await mix(page)).tracks[1].mute, true);
    await closeMixer(page);
    await page.evaluate(() => reader.play());
    await enable(page, { ...identity, practice: student(2) });
    await view(page, [2], 'P1-2-');
    await enable(page, identity);
    await view(page, [1, 3, 4]);
    assert.equal(await page.evaluate(() => reader.schedules.length), 1);
  });
  console.log('Untagged parity, legacy hide and mute, rejected reference printed only on request and excluded guide passed.');
}

export async function checkReference(browser, port) {
  const musicXml = await readFile(new URL('./harmony.musicxml', import.meta.url), 'utf8');
  const bindings = bind({ P1: { role: 'melody', audible: false } });
  const partRoles = { ...combined, bindings };
  const both = Array(5).fill([1, 2]).flat();
  await readerPage(browser, port, { musicXml, partRoles, clock: true }, async page => {
    await page.waitForFunction(() => reader.schedule);
    assert.deepEqual(await page.evaluate(() => [...new Set(reader.schedule.events.map(e => e.id))]), ['backing:chords', 'backing:bass']);
    await page.evaluate(() => { reader.play(); reader.handle.seek(3); });
    await view(page, both, 'P1-1-1-0');
    await page.evaluate(() => reader.handle.seek(5));
    await page.waitForFunction(() => document.querySelector('.playback-line') && !document.querySelector('.reader-note.is-playing'));
    await print(page, both);
    await enable(page, { ...partRoles, accompaniment: { ...accompaniment, printReference: false } });
    await page.waitForFunction(() => !reader.mix.printReference);
    await print(page, Array(5).fill(1));
    await view(page, both);
    assert.equal(await page.evaluate(() => reader.schedules.length), 1);
    console.log('Silent melody followed through a rest, generated reference printed on request and omitted independently.');
  });
}

export async function checkOwnFields(browser, port) {
  await readerPage(browser, port, { musicXml: await ensemble(), partRoles: identity, clock: true }, async page => {
    await page.evaluate(identity => {
      const practice = Object.assign(Object.create({ printReferences: true }), { targets: [{ partId: 'P1', staff: 2 }] });
      const accompaniment = Object.assign(Object.create({ generate: ['bass'] }), { staffId: 'P1-1' });
      reader.render({ partRoles: { ...identity, practice, accompaniment } });
    }, identity);
    await view(page, [2, 4]);
    const state = await mix(page);
    assert.deepEqual(state.tracks.filter(t => t.generated || t.print).map(t => t.id), ['P1-2'],
      'inherited fields must not add printed references or generated audio');
  });
}

const waitForRedraw = async (page, apply) => {
  const before = await page.evaluate(() => reader.state.renders);
  await apply();
  await page.waitForFunction(before => reader.state.renders > before && !document.querySelector('.is-painting'), before);
};
const profileBase = { ...combined, bindings: bind({ P1: { role: 'melody' } }) };
const profileRoles = (profile, rangeLevel) => ({
  ...profileBase,
  accompaniment: { ...accompaniment, profile, rangeLevel },
});
const schedule = page => page.evaluate(() => reader.schedule);
const melodyPlayback = page => page.evaluate(() => {
  const { instrument, gmSoundfont } = reader.mix.tracks.find(track => track.id === 'P1-1');
  return { instrument, gmSoundfont, events: reader.schedule.events.filter(event => event.id === 'P1-1') };
});
const plainChord = label => label.replaceAll('\uEA65', '').replace(/[♭\uEA64]/g, 'b').replaceAll('♯', '#');
const withoutPitchMetadata = ({ labels, staves }) => ({
  labels, staves: staves.map(({ notes, ...staff }) => staff),
});

function reviewScore(bars, { grand = false } = {}) {
  const attributes = `<divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time>
    ${grand ? '<staves>2</staves>' : ''}<clef number="1"><sign>G</sign><line>2</line></clef>
    ${grand ? '<clef number="2"><sign>F</sign><line>4</line></clef>' : ''}`;
  return `<?xml version="1.0"?><score-partwise version="4.0">
    <defaults><concert-score/></defaults>
    <part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>
    <part id="P1">${bars.map(({ fifths, root, alter = 0, bass, bassAlter = 0 }, index) => `<measure number="${index + 1}">
      <attributes><key><fifths>${fifths}</fifths><mode>major</mode></key>${index === 0 ? attributes : ''}</attributes>
      ${grand ? '<note><pitch><step>C</step><octave>5</octave></pitch><duration>4</duration><type>whole</type><staff>1</staff></note><backup><duration>4</duration></backup>' : ''}
      <harmony id="harmony-${index}"><root><root-step>${root}</root-step><root-alter>${alter}</root-alter></root><kind>major</kind>
      ${bass ? `<bass><bass-step>${bass}</bass-step><bass-alter>${bassAlter}</bass-alter></bass>` : ''}${grand ? '<staff>2</staff>' : ''}</harmony>
      <note><pitch><step>${root}</step><alter>${alter}</alter><octave>4</octave></pitch><duration>4</duration><type>whole</type>${grand ? '<staff>2</staff>' : ''}</note>
    </measure>`).join('')}</part></score-partwise>`;
}

export async function checkEnharmonicProfiles(browser, port, only) {
  const cases = [
    ['alto B', 'alto-saxophone', 0, { fifths: 5, root: 'B', bass: 'C', bassAlter: 1 }, 'Ab/Bb', ['a4', 'c5', 'e5'], 'E260', 4],
    ['trumpet F sharp', 'trumpet', 0, { fifths: 6, root: 'F', alter: 1, bass: 'G', bassAlter: 1 }, 'Ab/Bb', ['c4', 'e4', 'a4'], 'E260', 4],
    ['alto C plus six', 'alto-saxophone', 6, { fifths: 0, root: 'C', bass: 'D' }, 'Eb/F', ['e4', 'g4', 'b4'], 'E260', 3],
    ['trumpet E flat', 'trumpet', 0, { fifths: -3, root: 'E', alter: -1, bass: 'A', bassAlter: -1 }, 'F/Bb', ['f4', 'a4', 'c5'], 'E260', 1],
  ];
  for (const [name, profile, semitones, bar, label, notes, keyGlyph, count] of cases) {
    if (only && only !== name) continue;
    await readerPage(browser, port, { musicXml: reviewScore([bar]), clock: true, partRoles: profileBase,
      settings: { chordSymbols: true, semitones } }, async page => {
      await page.waitForFunction(() => reader.schedule);
      const baseline = await schedule(page);
      await waitForRedraw(page, () => enable(page, profileRoles(profile, 'beginner')));
      const [shown] = await page.evaluate(() => reader.engraving());
      assert.deepEqual(shown.labels.map(plainChord), [label], name + ' label and slash');
      assert.deepEqual(shown.staves[1].notes, notes, name + ' reference letters and register');
      assert.deepEqual(shown.staves.map(staff => staff.key), Array.from({ length: 2 }, () => Array(count).fill(keyGlyph)));
      assert.ok(shown.staves[1].stacks[0].every(note => note.length === 1), name + ' reference takes its accidentals from the key');
      assert.deepEqual(await schedule(page), baseline, name + ' sounding events');
      await print(page, [1, 2]);
      const [pdf] = await page.evaluate(() => reader.pages.at(-1).engraving);
      assert.deepEqual(pdf, withoutPitchMetadata(shown), name + ' PDF');
    });
  }
  console.log('Fixed reference letters, slash labels, PDF geometry and sounding-event parity passed.');
}

export async function checkBorrowedChordProfile(browser, port) {
  const musicXml = reviewScore([{ fifths: 1, root: 'E', alter: -1 }]);
  await readerPage(browser, port, { musicXml, clock: true, partRoles: profileBase,
    settings: { chordSymbols: true } }, async page => {
    await page.waitForFunction(() => reader.schedule);
    const baseline = await schedule(page);
    await waitForRedraw(page, () => enable(page, profileRoles('piano', 'advanced')));
    const [screen] = await page.evaluate(() => reader.engraving());
    assert.deepEqual(screen.labels.map(plainChord), ['Eb']);
    assert.deepEqual(screen.staves[1].notes, ['e3', 'g3', 'b3'], 'E-flat in G keeps its written letters');
    assert.deepEqual(screen.staves[1].stacks[0].map(([, ...accidentals]) => accidentals), [['E260'], [], ['E260']]);
    assert.deepEqual(await schedule(page), baseline);
    await print(page, [1, 2]);
    const [pdf] = await page.evaluate(() => reader.pages.at(-1).engraving);
    assert.deepEqual(pdf, withoutPitchMetadata(screen));
  });
  console.log('Borrowed E-flat in G keeps its authored spelling on screen and in the PDF.');
}

export async function checkReferenceKeyChanges(browser, port, only) {
  const musicXml = reviewScore([
    { fifths: -1, root: 'F' }, { fifths: 2, root: 'D' }, { fifths: -3, root: 'E', alter: -1 },
  ]);
  const cases = [
    ['trumpet whole', 'trumpet', undefined, 'notation', ['E262', 'E262', 'E260'], [1, 4, 1]],
    ['piano whole', 'piano', undefined, 'notation', ['E260', 'E262', 'E260'], [1, 2, 3]],
    ['trumpet chunks', 'trumpet', 2, 'notation', ['E262', 'E262', 'E260'], [1, 4, 1]],
    ['piano chunks', 'piano', 2, 'notation', ['E260', 'E262', 'E260'], [1, 2, 3]],
    ['guitar TAB both', 'guitar', 4, 'both', ['E260', 'E262', 'E260'], [1, 2, 3]],
    ['guitar hidden notation anchor', 'guitar', 4, 'tab', ['E260', 'E262', 'E260'], [1, 2, 3]],
  ];
  for (const [name, profile, chunkBudget, tabView, glyphs, counts] of cases) {
    if (only && name !== only) continue;
    const signature = (staff, index, label) => {
      const [current, courtesy, ...extra] = staff.boundary;
      assert.deepEqual(extra, [], label + ' has no duplicate boundary signatures');
      assert.deepEqual(current?.filter(item => item !== 'E261'), Array(counts[index]).fill(glyphs[index]), label + ' key glyphs');
      if (courtesy) {
        assert.ok(staff.lastInSystem && index + 1 < glyphs.length, label + ' only previews the next system’s key');
        assert.deepEqual(courtesy.filter(item => item !== 'E261'), Array(counts[index + 1]).fill(glyphs[index + 1]), label + ' courtesy key glyphs');
      }
    };
    await readerPage(browser, port, { musicXml, chunkBudget, clock: true, partRoles: profileRoles(profile),
      settings: { chordSymbols: true, barsPerLine: 1, zoom: 0.55, tabView } }, async page => {
      const staves = tabView === 'both' ? [1, 2, 101] : tabView === 'tab' ? [101, 2] : [1, 2];
      await view(page, [...staves, ...staves, ...staves]);
      const keys = await page.evaluate(() => reader.keyGroups());
      const screen = await page.evaluate(() => reader.engraving());
      const references = keys.map(bar => bar.find(staff => staff.staff === '2'));
      references.forEach((ref, index) => assert.deepEqual(ref.inline, [], name + ' bar ' + (index + 1) + ' has no inline signature'));
      references.forEach((ref, index) => signature(ref, index, name + ' bar ' + (index + 1)));
      if (chunkBudget) assert.ok(await page.evaluate(budget => reader.chunkedImport &&
        [2, 3].every(page => reader.chunkRenders.some(render => render.budget === budget && render.pages.includes(page))), chunkBudget));
      await print(page, [...staves, ...staves, ...staves]);
      const pdf = await page.evaluate(() => reader.pages.at(-1));
      for (const [index, bar] of pdf.keyGroups.entries()) {
        const ref = bar.find(staff => staff.staff === '2');
        assert.deepEqual(ref.inline, [], name + ' PDF bar ' + (index + 1) + ' has no inline signature');
        signature(ref, index, name + ' PDF bar ' + (index + 1));
        assert.deepEqual(pdf.engraving[index].staves.find(staff => staff.staff === '2').stacks,
          screen[index].staves.find(staff => staff.staff === '2').stacks);
      }
    });
  }
  console.log('Boundary key signatures passed on screen, in forced chunks, in TAB views and in downloaded PDFs.');
}

export async function checkSecondStaffProfilePicker(browser, port) {
  const partRoles = { ...profileRoles('trumpet'), accompaniment: { ...profileRoles('trumpet').accompaniment, staffId: 'P1-2' } };
  const musicXml = reviewScore([{ fifths: -1, root: 'F' }], { grand: true });
  await readerPage(browser, port, { musicXml, chrome: 'minimal', controls: { instrumentSwitch: true },
    clock: true, partRoles, settings: { chordSymbols: true } }, async page => {
    const engraving = () => page.evaluate(() => reader.engraving()[0]);
    assert.deepEqual((await engraving()).labels.map(plainChord), ['G']);
    await page.waitForFunction(() => reader.schedule);
    const baseline = await schedule(page);
    const upper = (await engraving()).staves[0];
    await page.getByRole('button', { name: 'Choose your instrument' }).click();
    const picker = page.getByRole('dialog', { name: 'Choose your instrument' });
    assert.equal(await picker.getByRole('button', { name: 'Trumpet', exact: true }).getAttribute('aria-pressed'), 'true');
    await waitForRedraw(page, () => picker.getByRole('button', { name: 'Trombone', exact: true }).click());
    const bar = await engraving();
    assert.deepEqual(bar.labels.map(plainChord), ['F']);
    assert.deepEqual(bar.staves.map(staff => [staff.staff, staff.clef]), [['1', ['E050']], ['2', ['E062']], ['3', ['E062']]]);
    await page.waitForFunction(() => reader.schedule);
    assert.deepEqual((await schedule(page)).events.filter(event => event.id !== 'P1-2'), baseline.events.filter(event => event.id !== 'P1-2'));
    assert.equal((await mix(page)).tracks.find(track => track.id === 'P1-2').instrument, 'trombone');
    assert.deepEqual(bar.staves[0], upper);
  });
  console.log('Minimal picker changed the profiled second staff and its silent reference. The upper staff and its events matched.');
}

export async function checkProfileDiagnosticVisibility(browser, port) {
  const musicXml = await fixture('harmony/profiles');
  const piano = profileRoles('piano', 'beginner');
  const disabled = { ...piano, accompaniment: { ...piano.accompaniment, reference: false } };
  const span = state => state.diagnostics.some(item => item.target === 'span');
  await readerPage(browser, port, { musicXml, clock: true, partRoles: disabled }, async page => {
    await page.waitForFunction(() => reader.mix && reader.schedule);
    assert.equal(span(await mix(page)), false, 'unrequested reference does not emit a span diagnostic');
    const baseline = await schedule(page);
    const printOnly = { ...disabled, accompaniment: { ...disabled.accompaniment, printReference: true } };
    const practicePrint = { ...piano, bindings: bind({ P1: { role: 'melody', visible: false } }),
      practice: { ...student(1), printReferences: true } };
    for (const [partRoles, screen] of [[piano, true], [printOnly, false], [practicePrint, false]]) {
      await enable(page, partRoles);
      await page.waitForFunction(() => reader.mix?.diagnostics.some(item => item.target === 'span'));
      assert.deepEqual(await schedule(page), baseline);
      const state = await mix(page);
      assert.equal(state.reference, screen);
      assert.equal(state.printReference, true);
      await enable(page, disabled);
      await page.waitForFunction(() => reader.mix && !reader.mix.printReference && !reader.mix.reference);
      assert.equal(span(await mix(page)), false);
    }
  });
  console.log('Reference diagnostics follow screen and print requests.');
}

export async function checkWrittenProfiles(browser, port) {
  const musicXml = await fixture('harmony/profiles');
  await readerPage(browser, port, { musicXml, clock: true, partRoles: profileBase, settings: { chordSymbols: true } }, async page => {
    await view(page, [1, 2, 1, 2, 1, 2, 1, 2]);
    await page.waitForFunction(() => reader.schedule);
    const baseline = await schedule(page);
    assert.deepEqual(baseline.events.filter(event => event.id === 'backing:bass').map(event => event.midi), [41, 36]);
    const omitted = () => page.evaluate(() => reader.engraving());
    const baselineView = await omitted();
    await print(page, [1, 2, 1, 2, 1, 2, 1, 2]);
    const baselinePdf = await page.evaluate(() => reader.pages.at(-1).engraving);

    await waitForRedraw(page, () => enable(page, profileRoles('trumpet', 'beginner')));
    const trumpet = await omitted();
    assert.deepEqual(trumpet[0].staves.map(s => [s.clef, s.key]), [[['E050'], ['E262']], [['E050'], ['E262']]]);
    assert.deepEqual(trumpet[0].staves[1].notes, ['b3', 'd4', 'f4', 'g4']);
    assert.deepEqual(trumpet[1].staves[1].notes, ['a3', 'c4', 'e4', 'g4']);
    assert.deepEqual(trumpet.slice(0, 3).map(bar => bar.labels), [['G7'], ['A7/G'], ['G/D']]);
    assert.deepEqual(trumpet[0].staves[0].notes, ['g4']);
    assert.deepEqual(await schedule(page), baseline, 'trumpet leaves all sounding events and source labels intact');
    await print(page, [1, 2, 1, 2, 1, 2, 1, 2]);
    const trumpetPdf = await page.evaluate(() => reader.pages.at(-1).engraving);
    assert.deepEqual(trumpetPdf[0], withoutPitchMetadata(trumpet[0]));
    assert.ok(trumpetPdf[0].staves[1].stacks.flat().every(([offset]) => Number.isFinite(offset)));
    assert.deepEqual(trumpetPdf[1], withoutPitchMetadata(trumpet[1]));
    assert.ok(trumpetPdf[1].staves[1].stacks.flat().every(([offset]) => Number.isFinite(offset)));

    await waitForRedraw(page, () => page.evaluate(() => reader.render({ settings: { chordSymbols: true, semitones: 2 } })));
    await page.waitForFunction(() => reader.schedule?.semitones === 2);
    assert.deepEqual((await omitted())[0].labels, ['A7']);
    assert.equal((await schedule(page)).events.find(event => event.id === 'backing:bass').midi, 43);
    await waitForRedraw(page, () => page.evaluate(() => reader.render({ settings: { chordSymbols: true, semitones: 0 } })));
    await page.waitForFunction(() => reader.schedule?.semitones === 0);
    assert.deepEqual(await schedule(page), baseline);

    await waitForRedraw(page, () => enable(page, profileRoles('piano', 'beginner')));
    const piano = await omitted();
    assert.deepEqual(piano[0].staves.map(s => [s.clef, s.key]), [[['E050'], ['E260']], [['E062'], ['E260']]], 'piano LH uses the bass clef and melody key');
    assert.deepEqual(piano[2].staves[1].notes, ['c3', 'f3', 'a3']);
    assert.deepEqual(piano[2].labels, ['F/C']);
    assert.deepEqual(piano[3].labels, baselineView[3].labels);
    assert.deepEqual(piano[3].staves[1].notes, []);
    assert.ok((await mix(page)).diagnostics.some(d => d.target === 'span' && d.reason.includes('profile limits')));
    assert.deepEqual(await schedule(page), baseline, 'piano span diagnostic leaves the backing schedule intact');
    await print(page, [1, 2, 1, 2, 1, 2, 1, 2]);
    const pianoPdf = await page.evaluate(() => reader.pages.at(-1).engraving);
    assert.deepEqual(pianoPdf[0], withoutPitchMetadata(piano[0]));
    assert.ok(pianoPdf[0].staves[1].stacks.flat().every(([offset]) => Number.isFinite(offset)));
    assert.deepEqual(pianoPdf[2], withoutPitchMetadata(piano[2]));
    assert.ok(pianoPdf[2].staves[1].stacks.flat().every(([offset]) => Number.isFinite(offset)));

    await waitForRedraw(page, () => enable(page, profileBase));
    assert.deepEqual(await omitted(), baselineView);
    await print(page, [1, 2, 1, 2, 1, 2, 1, 2]);
    assert.deepEqual(await page.evaluate(() => reader.pages.at(-1).engraving), baselinePdf);
    for (const options of [profileRoles('unknown'), profileRoles('trumpet', 'unknown')]) {
      await enable(page, options);
      await page.waitForFunction(() => reader.mix?.diagnostics.some(d => d.reason === 'Invalid accompaniment request'));
      await page.waitForFunction(() => reader.schedule?.events.every(event => event.id === 'P1-1'));
      assert.equal((await schedule(page)).events.length, 4);
      await view(page, [1, 1, 1, 1]);
    }
    console.log('Trumpet and piano LH screen and PDF projection, key changes, omitted parity and invalid requests passed.');
  });
}

export async function checkAuthoredLeftHand(browser, port) {
  const musicXml = (await fixture('harmony/profiles'))
    .replace('<clef>', '<staves>2</staves><clef number="1">')
    .replace('</attributes>', '<clef number="2"><sign>F</sign><line>4</line></clef></attributes>')
    .replaceAll('</note>', '<staff>1</staff></note><backup><duration>4</duration></backup><note><pitch><step>C</step><octave>2</octave></pitch><duration>4</duration><type>whole</type><staff>2</staff></note>');
  const bindings = bind({ P1: { role: 'melody', staves: {
    2: { role: 'accompaniment', function: 'chords', visible: true, print: true },
  } } });
  const base = { ...profileBase, bindings };
  await readerPage(browser, port, { musicXml, clock: true, partRoles: base, persist: 'profile-piano',
    settings: { chordSymbols: true, instrument: 'cello', autoRange: false } }, async page => {
    await page.waitForFunction(() => reader.schedule);
    const baseline = await schedule(page);
    const saved = await record(page);
    assert.equal(saved['P1-1'].switch.instrument, 'cello');
    assert.equal(saved['P1-2'].switch.instrument, 'cello');
    assert.deepEqual(baseline.events.filter(event => event.id === 'P1-2').map(event => event.midi), [36, 36, 36, 36]);
    assert.ok(!baseline.events.some(event => event.id === 'backing:chords'));
    await waitForRedraw(page, () => enable(page, { ...profileRoles('piano', 'beginner'), bindings }));
    const first = await page.evaluate(() => reader.engraving()[0].staves);
    assert.deepEqual(first.map(staff => staff.staff), ['1', '3', '2']);
    assert.deepEqual(first[2].notes, ['c2']);
    assert.deepEqual(await schedule(page), baseline);
    await page.getByRole('button', { name: 'Instrument for Piano · 2', exact: true }).click();
    await waitForRedraw(page, () => page.locator('.instrument-picker-panel').getByRole('button', { name: 'As written', exact: true }).click());
    const result = await record(page);
    assert.equal(result['P1-2'].switch, undefined);
    assert.deepEqual(result['P1-1'], saved['P1-1'], 'editing the sibling staff preserves the profiled melody’s saved switch');
    console.log('An authored LH keeps its pitch and rhythm. Editing its switch preserves the profiled melody’s saved record.');
  });
}

async function pickMelody(page, name, partName = 'Piano') {
  const picker = page.locator('.instrument-picker-panel');
  if (!(await picker.isVisible())) await page.getByRole('button', { name: `Instrument for ${partName}`, exact: true }).click();
  await waitForRedraw(page, () => picker.getByRole('button', { name, exact: true }).click());
  await page.waitForFunction(() => reader.schedule);
}

export async function checkProfilePickOctaves(browser, port, only) {
  const musicXml = await fixture('harmony/profiles');
  const high = musicXml.replaceAll('<octave>5', '<octave>6').replaceAll('<octave>4', '<octave>5');
  for (const name of ['before pick', 'saved move', 'between picks', 'reset', 'transpose pin', 'beginner level', 'host range pin']) {
    if (only && only !== name) continue;
    const hostRange = name === 'host range pin';
    const level = name === 'beginner level' || hostRange ? 'beginner' : 'intermediate';
    let ordinary;
    for (const profiled of [false, true]) {
      const roles = profiled ? profileRoles('trumpet', level) : profileBase;
      const partRoles = name === 'saved move' ? profileBase : roles;
      const props = { musicXml: name === 'transpose pin' || level === 'beginner' ? high : musicXml,
        partRoles, clock: true, persist: 'profile-octaves', settings: { rangeLevel: profiled ? 'intermediate' : level } };
      const result = await readerPage(browser, port, props, async (page, load) => {
        const toolbar = page.locator('.octave-toolbar');
        const openTool = async () => {
          const closePicker = page.getByRole('button', { name: 'Close voice picker' });
          if (await closePicker.isVisible()) await closePicker.click();
          await page.getByRole('button', { name: 'Options', exact: true }).click();
          await page.locator('.pitch-panel .octave-tool-toggle').click();
          await toolbar.waitFor();
        };
        const move = async index => {
          await openTool();
          await page.locator(`.score-system .reader-note[data-note-id="P1-1-${index}-0"]`).dispatchEvent('click');
          await toolbar.getByText(/1 note selected/).waitFor();
          await waitForRedraw(page, () => toolbar.locator('.octave-up').click());
          await toolbar.locator('.octave-done').click();
        };
        const snapshot = async () => {
          await page.waitForFunction(() => reader.schedule);
          const playback = await melodyPlayback(page);
          const notes = await page.evaluate(() => reader.engraving().flatMap(bar => bar.staves.find(staff => staff.staff === '1').notes));
          return { playback, notes };
        };
        let saved = await record(page);
        const steps = [];
        if (['before pick', 'saved move', 'reset'].includes(name)) await move(0);
        if (name === 'saved move') {
          saved = await record(page);
          assert.deepEqual(Object.values(saved['P1-1'].switch.octaves), [12]);
          await load({ partRoles: roles });
        }
        await pickMelody(page, name === 'transpose pin' || hostRange ? 'Trombone' : 'Trumpet');
        steps.push(await snapshot());
        if (name === 'before pick' || name === 'saved move') await move(2);
        if (name === 'between picks') {
          await move(0);
          await move(2);
          await pickMelody(page, 'Flute');
          steps.push(await snapshot());
          await move(1);
        }
        if (name === 'reset') {
          await openTool();
          const reset = toolbar.locator('.octave-reset');
          if (await reset.getAttribute('aria-disabled') === 'true') steps.push({ resetDisabled: true });
          else await waitForRedraw(page, () => reset.click());
        }
        if (name === 'transpose pin') {
          await move(0);
          steps.push(await snapshot());
          for (const semitones of [-12, 12]) {
            await waitForRedraw(page, () => page.evaluate(semitones => reader.handle.transpose(semitones), semitones));
            steps.push(await snapshot());
          }
        }
        if (hostRange) {
          await move(0);
          steps.push(await snapshot());
          for (const rangeLevel of ['advanced', 'beginner']) {
            const renders = await page.evaluate(() => reader.state.renders);
            await waitForRedraw(page, () => profiled ? enable(page, profileRoles('trumpet', rangeLevel))
              : page.evaluate(rangeLevel => reader.render({ settings: { rangeLevel } }), rangeLevel));
            steps.push(await snapshot());
            assert.equal(await page.evaluate(() => reader.state.renders), renders + 1, 'one redraw per host range change');
          }
        }
        if (name === 'beginner level') {
          await pickMelody(page, 'Advanced');
          const advanced = await snapshot();
          assert.deepEqual(advanced.playback.events.map(event => event.midi), [77, 79, 81, 86]);
          steps.push(advanced);
          await pickMelody(page, 'As written');
          const written = await snapshot();
          assert.equal(written.playback.instrument, 'piano');
          assert.deepEqual(written.playback.events.map(event => event.midi), [77, 79, 81, 86]);
        }
        steps.push(await snapshot());
        if (profiled) assert.deepEqual(await record(page), saved, `${name}: saved parts`);
        return steps;
      });
      const pitches = result.map(step => step.playback?.events.map(event => event.midi) ?? step);
      console.log(name, profiled ? 'profile' : 'ordinary', JSON.stringify(pitches), JSON.stringify(result.map(step => step.notes)));
      if (profiled) assert.deepEqual(result, ordinary, `${name}: drawn notes and sounding schedule match the ordinary picker`);
      else {
        const expected = { 'before pick': [77, 67, 81, 74], 'saved move': [77, 67, 81, 74],
          'between picks': [77, 79, 81, 74], reset: [65, 67, 69, 74], 'host range pin': [65, 67, 69, 74] }[name];
        if (expected) assert.deepEqual(pitches.at(-1), expected);
        if (name === 'transpose pin') assert.equal(pitches.at(-1)[0], 77);
        ordinary = result;
      }
    }
  }
}

export async function checkProfilePickPlayback(browser, port) {
  const writtenSource = (await fixture('harmony/profiles')).replaceAll('<octave>5', '<octave>6').replaceAll('<octave>4', '<octave>5');
  const sources = [
    ['concert', writtenSource.replace('<part-list>', '<defaults><concert-score/></defaults><part-list>'), 'Piano'],
    ['B♭ written', writtenSource.replace('<part-name>Piano', '<part-name>Clarinet')
      .replace('</attributes>', '<transpose><diatonic>-1</diatonic><chromatic>-2</chromatic></transpose></attributes>'), 'Clarinet'],
  ];
  for (const [basis, musicXml, partName] of sources) {
    for (const [name, instrument] of [['Trumpet', 'trumpet'], ['Trombone', 'trombone']]) {
      const expected = await readerPage(browser, port, { musicXml, partRoles: profileBase, clock: true, settings: { rangeLevel: 'beginner' } }, async page => {
        await pickMelody(page, name, partName);
        const playback = await melodyPlayback(page);
        assert.equal(playback.instrument, instrument);
        assert.equal(playback.events.length, 4);
        return playback;
      });
      await readerPage(browser, port, { musicXml, partRoles: profileRoles('flute', 'beginner'), clock: true }, async page => {
        await page.waitForFunction(() => reader.schedule);
        const before = await schedule(page);
        await pickMelody(page, name, partName);
        const actual = await melodyPlayback(page);
        assert.deepEqual(actual, expected, `${basis} / ${name}: profile and ordinary pick playback`);
        const after = await schedule(page);
        const backing = events => events.filter(event => event.id.startsWith('backing:'));
        assert.ok(backing(before.events).length);
        assert.deepEqual(backing(after.events), backing(before.events));
        assert.deepEqual(after.harmony, before.harmony);
        assert.ok(actual.events.some((event, index) => event.midi !== before.events.filter(event => event.id === 'P1-1')[index].midi),
          'The fixture forces at least one fitted octave');
        console.log(basis, name, actual.gmSoundfont, actual.events.map(event => [event.midi, event.startSeconds, event.soundEndSeconds]));
      });
    }
  }
  console.log('Profile and ordinary picks match for trumpet and trombone on concert and B♭-written sources.');
}

async function selectViolinSound(page) {
  const picker = page.locator('.instrument-picker-panel');
  if (!(await picker.isVisible())) await page.getByRole('button', { name: 'Instrument for Piano', exact: true }).click();
  await picker.getByRole('button', { name: 'Sound', exact: true }).click();
  await picker.getByRole('button', { name: 'Strings', exact: true }).click();
  await picker.locator('.instrument-picker-grid').getByRole('button', { name: 'Violin', exact: true }).click();
  await page.waitForFunction(() => reader.mix?.tracks.find(track => track.id === 'P1-1')?.gmSoundfont === 'violin' && reader.schedule);
}

export async function checkProfilePickTransport(browser, port) {
  const musicXml = await fixture('harmony/profiles');
  for (const clock of [false, true]) {
    let ordinary;
    for (const partRoles of [profileBase, profileRoles('flute')]) {
      const outcome = await readerPage(browser, port, { musicXml, partRoles, clock }, async page => {
        await selectViolinSound(page);
        await page.evaluate(() => reader.play());
        if (!clock) await page.waitForFunction(() => reader.attacks.length === 6);
        await view(page, [1, 2, 1, 2, 1, 2, 1, 2], 'P1-1-0-');
        const before = await page.evaluate(() => ({ attacks: reader.attacks.length, starts: reader.starts.length }));
        await pickMelody(page, 'Trombone');
        assert.equal((await melodyPlayback(page)).gmSoundfont, 'trombone', 'the instrument pick takes precedence over the source Sound choice');
        if (clock) {
          assert.deepEqual(await page.evaluate(() => reader.clockState), { time: .25, playing: true });
          await page.evaluate(() => reader.seek(reader.schedule.events.find(event => event.noteId === 'P1-1-1-0').startSeconds + .25));
          await view(page, [1, 2, 1, 2, 1, 2, 1, 2], 'P1-1-1-');
        } else {
          await page.waitForFunction(() => reader.state.stops === 1);
          await view(page, [1, 2, 1, 2, 1, 2, 1, 2], null);
        }
        const stopped = await page.evaluate(() => ({ attacks: reader.attacks.length, starts: reader.starts.length }));
        assert.deepEqual(stopped, before, 'the instrument pick added no attack');
        const picked = await melodyPlayback(page);
        let restarted = [];
        if (!clock) {
          await page.evaluate(() => reader.play());
          await page.waitForFunction(before => reader.attacks.length > before, before.attacks);
          restarted = await page.evaluate(before => reader.attacks.slice(before).map(({ note, sound }) => [note, sound]), before.attacks);
          assert.ok(restarted.some(([note, sound]) => note === picked.events[0].midi && /trombone/i.test(sound)));
          await page.evaluate(() => reader.handle.stop());
        } else assert.deepEqual(stopped, { attacks: 0, starts: 0 });
        await selectViolinSound(page);
        const soundOverride = await melodyPlayback(page);
        assert.deepEqual(soundOverride.events, picked.events, 'the Sound choice preserves fitted pitches and timing');
        await pickMelody(page, 'Trumpet');
        assert.equal((await melodyPlayback(page)).gmSoundfont, 'trumpet', 'a different instrument clears the Sound override');
        return { picked, soundOverride, restarted, stopped };
      });
      if (ordinary) assert.deepEqual(outcome, ordinary);
      else ordinary = outcome;
    }
    console.log(clock ? 'External' : 'Native', 'clock: pick during playback, attacks and Sound precedence match the ordinary picker.');
  }
}

export async function checkProfileOverlay(browser, port) {
  const musicXml = await fixture('harmony/profiles');
  const persist = 'profile-overlay';
  const settings = { chordSymbols: true, instrument: 'alto-saxophone' };
  await readerPage(browser, port, { musicXml, persist, settings, partRoles: profileBase, clock: true }, async (page, load) => {
    const saved = await record(page);
    assert.equal(saved['P1-1'].switch.instrument, 'alto-saxophone');
    const engraving = () => page.evaluate(() => reader.engraving()[0]);
    const label = async expected => assert.deepEqual((await engraving()).labels, [expected]);
    const pick = name => pickMelody(page, name);
    await label('D7');
    await page.waitForFunction(() => reader.schedule);
    const baseline = await schedule(page);
    const savedMelody = await melodyPlayback(page);
    await load({ partRoles: profileRoles('trumpet') });
    await label('G7');
    await page.waitForFunction(() => reader.schedule);
    assert.deepEqual(await schedule(page), baseline);
    assert.deepEqual(await melodyPlayback(page), savedMelody);
    await pick('Beginner');
    assert.deepEqual(await schedule(page), baseline);
    assert.deepEqual(await melodyPlayback(page), savedMelody);
    await pick('As written');
    await label('F7');
    assert.equal((await melodyPlayback(page)).instrument, 'piano');
    assert.deepEqual((await melodyPlayback(page)).events.map(event => event.midi), [65, 67, 69, 74]);
    assert.deepEqual(await record(page), saved);
    await load({ partRoles: profileRoles('trumpet') });
    await label('G7');
    await pick('Trombone');
    await label('F7');
    assert.deepEqual((await engraving()).staves.map(staff => staff.clef), [['E062'], ['E062']]);
    assert.equal((await melodyPlayback(page)).instrument, 'trombone');
    assert.deepEqual(await record(page), saved);
    await selectViolinSound(page);
    assert.deepEqual(await record(page), saved, 'the Sound override on a session instrument is session-only');
    await load({ partRoles: profileRoles('tenor-saxophone') });
    await label('G7');
    assert.deepEqual((await engraving()).staves[0].notes, ['g5']);
    await page.waitForFunction(() => reader.schedule);
    assert.deepEqual(await melodyPlayback(page), savedMelody);
    await pick('Trombone');
    await waitForRedraw(page, () => enable(page, profileRoles('trumpet')));
    assert.deepEqual((await engraving()).staves[0].notes, ['g4']);
    await page.waitForFunction(() => reader.schedule);
    assert.deepEqual(await melodyPlayback(page), savedMelody);
    for (const key of ['arrangement', 'edition', 'revision']) {
      await pick('Trombone');
      await waitForRedraw(page, () => enable(page, { ...profileRoles('trumpet'), [key]: 'new' }));
      await page.waitForFunction(() => reader.schedule);
      assert.equal((await melodyPlayback(page)).instrument, savedMelody.instrument);
      assert.deepEqual(await record(page), saved);
      await enable(page, profileRoles('trumpet'));
      await page.waitForFunction(({ key, value }) => reader.schedule?.[key] === value, { key, value: identity[key] });
    }
    await pick('Trombone');
    await waitForRedraw(page, () => page.evaluate(musicXml => reader.render({ musicXml }), musicXml.replace('Teaching profiles', 'Replacement score')));
    assert.deepEqual((await engraving()).staves[0].notes, ['g4'], 'same arrangement and profile on a replacement document clears the pick');
    await page.waitForFunction(() => reader.schedule);
    assert.equal((await melodyPlayback(page)).instrument, savedMelody.instrument, 'the replacement uses the host switch');
    await waitForRedraw(page, () => page.evaluate(musicXml => reader.render({ musicXml }), musicXml));
    await pick('Trombone');
    const pending = await page.evaluate(async persist => {
      const { readerStorage } = await import('/packages/pepperscore/src/lib/storage.ts');
      const db = readerStorage(persist).scoreDb;
      const write = db.write;
      return new Promise(resolve => {
        db.write = state => {
          db.write = write;
          write(state);
          window.dispatchEvent(new PageTransitionEvent('pagehide'));
          resolve(JSON.parse(localStorage.getItem(persist + '-pending-v2:' + state.source.sha256))?.state.parts);
        };
        reader.handle.setPitchColours(true);
      });
    }, persist);
    assert.deepEqual(pending, saved, 'unload while a session pick is active preserves the entire saved parts record');
    await load({ partRoles: profileRoles('trumpet') });
    await label('G7');
    await page.waitForFunction(() => reader.schedule);
    assert.deepEqual(await melodyPlayback(page), savedMelody);
    await pick('Trombone');
    await waitForRedraw(page, () => enable(page, profileBase));
    await label('D7');
    await page.waitForFunction(() => reader.schedule);
    assert.deepEqual(await schedule(page), baseline);
    assert.deepEqual(await record(page), saved);
    console.log('Saved legacy switch, same and changed profile reload, live picks, replacement, unload and removal passed.');
  });
}

export async function checkProfileLevels(browser, port) {
  const musicXml = (await fixture('harmony/profiles')).replace('<part-list>', '<defaults><concert-score/></defaults><part-list>')
    .replace('<root-step>F</root-step></root><kind>dominant</kind>', '<root-step>B</root-step></root><kind>major</kind>');
  await readerPage(browser, port, { musicXml, partRoles: profileRoles('trumpet', 'beginner'), clock: false,
    settings: { chordSymbols: true, bpm: 30, rangeLevel: 'advanced' } }, async page => {
    const notes = () => page.evaluate(() => reader.engraving()[0].staves[1].notes);
    assert.deepEqual(await notes(), ['c4', 'e4', 'g4'], 'explicit beginner level takes precedence and written projection applies to a concert-basis score');
    await page.evaluate(() => reader.play());
    await page.waitForFunction(() => reader.attacks.length >= 5);
    const before = await page.evaluate(() => ({ attacks: reader.attacks.slice(), starts: reader.starts.slice(), stops: reader.state.stops }));
    await waitForRedraw(page, () => enable(page, profileRoles('clarinet')));
    assert.deepEqual(await notes(), ['c5', 'e5', 'g5'], 'falls back to the reader advanced level');
    assert.deepEqual(await page.evaluate(() => ({ attacks: reader.attacks, starts: reader.starts, stops: reader.state.stops })), before,
      'changing the profile mid-hold leaves native attacks and transport intact');
    await page.evaluate(() => reader.handle.stop());
    await waitForRedraw(page, () => page.evaluate(() => reader.render({ settings: { chordSymbols: true } })));
    assert.deepEqual(await notes(), ['c4', 'e4', 'g4'], 'falls back to intermediate when the reader level is absent');
    await waitForRedraw(page, () => enable(page, profileRoles('ukulele')));
    await page.getByRole('button', { name: 'Both', exact: true }).waitFor();
    await waitForRedraw(page, () => page.getByRole('button', { name: 'Both', exact: true }).click());
    await page.waitForFunction(() => reader.engraving()[0].staves.some(staff => staff.staff === '101'));
    assert.deepEqual((await mix(page)).tracks.find(track => track.id === 'P1-1').instrument, 'piano');
    console.log('Profile level precedence, native hold, concert-basis projection and ukulele TAB passed.');
  });
}

const nylon = 'acoustic_guitar_nylon', piano = 'acoustic_grand_piano', bass = 'acoustic_bass';
const chordId = 'backing:chords', bassId = 'backing:bass';
const cardRoles = (shapes, patch = {}) => ({
  ...cardIdentity, bindings: bind({ P1: { role: 'melody' } }),
  accompaniment: { staffId: 'P1-1', generate: ['chords', 'bass'], reference: true,
    chordVoice: 'guitar-top3', shapes, ...patch },
});
const twoVoices = cardXml.replace('<root-step>F</root-step>', '<root-step>C</root-step>').replace('<part-name>Piano', '<part-name>Flute');
const onlyFirst = { eventId: 'c', occurrence: 0, ...choice('C', synthetic([null, null, null, 5, 5, 3])) };
const voices = cardRoles(cardBundle({ xml: twoVoices, overrides: [onlyFirst] }));
const waitForCards = page => page.waitForFunction(() => reader.schedule?.events.some(event => event.gmSoundfont === 'acoustic_grand_piano'));
const cardEvents = async page => (await schedule(page)).events.filter(event => event.id === chordId);

export async function checkUnreadableCardBundle(browser, port) {
  await readerPage(browser, port, { musicXml: twoVoices, partRoles: voices, settings: { bpm: 120 } }, async page => {
    await waitForCards(page);
    await Promise.race([
      page.waitForEvent('pageerror').then(error => { throw error; }),
      (async () => {
        await page.evaluate(roles => {
          roles.accompaniment.shapes = new Proxy(roles.accompaniment.shapes, {
            ownKeys() { throw new Error('Unreadable shape bundle'); },
          });
          reader.render({ partRoles: roles });
        }, voices);
        await page.getByRole('status').filter({ hasText: 'Shape bundle rejected for this song.' }).waitFor();
      })(),
    ]);
    assert.deepEqual((await mix(page)).diagnostics.filter(d => d.missingShape).map(d => d.reason), ['Rejected shape bundle']);
    await page.evaluate(() => reader.play());
    await page.waitForFunction(() => reader.attacks.some(attack => attack.sound === 'flute'));
  }, () => {
    // React's development profiler inspects props outside the reader.
    console.timeStamp = undefined;
  });
  console.log('An unreadable bundle is rejected and the native player starts the melody.');
}

export async function checkCardStatusRegion(browser, port) {
  const complete = cardRoles(cardBundle({ xml: twoVoices, approvedCards: [choice('C', corpus.cTop)] }));
  const { chordVoice, ...withoutVoice } = complete.accompaniment;
  for (const chrome of ['minimal', 'full']) {
    await readerPage(browser, port, { musicXml: twoVoices, partRoles: complete, clock: true, chrome }, async page => {
      const status = page.locator('.shape-status');
      assert.equal(await status.count(), 1, `${chrome}: empty status is mounted before any gap`);
      assert.equal(await status.getAttribute('role'), 'status');
      assert.equal(await status.textContent(), '');
      const original = await status.elementHandle();
      const initialBox = await page.locator('.score-viewport').boundingBox();
      await enable(page, voices);
      await page.getByRole('status').filter({ hasText: 'Shape unavailable for C' }).waitFor();
      assert.ok(await status.evaluate((node, original) => node === original, original));
      await enable(page, complete);
      await page.waitForFunction(node => node.isConnected && node.textContent === '', original);
      assert.deepEqual(await page.locator('.score-viewport').boundingBox(), initialBox);
      await enable(page, { ...complete, accompaniment: withoutVoice });
      await status.waitFor({ state: 'detached' });
      assert.deepEqual(await page.locator('.score-viewport').boundingBox(), initialBox, 'empty status takes no space');
    });
  }
  console.log('Both chromes retain an empty live region without shifting the score when there is no message.');
}

export async function checkCardImports(browser, port) {
  const roles = cardRoles(cardBundle({ approvedCards: [choice('C', corpus.cTop), choice('F', corpus.fTop)] }));
  await readerPage(browser, port, { musicXml: cardXml, partRoles: roles, clock: true }, async page => {
    await page.waitForFunction(() => reader.schedule);
    const expected = await cardEvents(page);
    assert.deepEqual(expected.map(event => event.midi), [55, 60, 64, 57, 60, 65]);
    for (const bom of ['', '\uFEFF']) {
      const xml = bom + cardXml;
      const scoped = { ...roles, accompaniment: { ...roles.accompaniment,
        shapes: cardBundle({ xml, approvedCards: roles.accompaniment.shapes.approvedCards }) } };
      const zip = [...zipSync({
        'META-INF/container.xml': strToU8('<container><rootfiles><rootfile full-path="score.xml"/></rootfiles></container>'),
        'score.xml': strToU8(xml),
        'other.xml': strToU8(cardXml.replace('Prélude', 'Wrong member')),
      })];
      for (const [name, input] of [['musicxml', xml], ['mxl', zip], ['text', xml]]) {
        for (const late of [false, true]) {
          await page.reload();
          await page.waitForFunction(() => window.reader);
          await page.evaluate(({ name, input, scoped, late }) => {
            const file = name === 'text' ? undefined : new File([typeof input === 'string' ? input : new Uint8Array(input)], 'song.' + name);
            reader.render({ file, musicXml: name === 'text' ? input : undefined, partRoles: late ? false : scoped, clock: true });
          }, { name, input, scoped, late });
          await page.waitForFunction(() => reader.state.ready.length);
          if (late) {
            await page.waitForFunction(() => !reader.mix && !reader.schedule);
            await enable(page, scoped);
          }
          await page.waitForFunction(() => reader.schedule?.events.filter(e => e.id === 'backing:chords').length === 6);
          assert.deepEqual(await cardEvents(page), expected, `${name}, BOM count ${bom.length}, late ${late}`);
        }
      }
    }
    await page.evaluate(xml => reader.render({ musicXml: xml }), cardXml.replace('Prélude', 'Préluda'));
    await page.getByRole('status').filter({ hasText: 'Shape bundle rejected for this song.' }).waitFor();
    assert.equal((await mix(page)).diagnostics.filter(d => d.missingShape).length, 2);
  });
  console.log('UTF-8, optional BOM, MXL selected member, late opt-in and changed-source rejection passed.');
}

export async function checkCardVoices(browser, port) {
  for (const chrome of ['minimal', 'full']) {
    await readerPage(browser, port, {
      musicXml: twoVoices, partRoles: voices, clock: chrome === 'minimal', chrome, settings: { bpm: 120, chordSymbols: true },
    }, async page => {
      await waitForCards(page);
      const status = page.getByRole('status').filter({ hasText: 'Shape unavailable for C' });
      assert.equal(await status.count(), 1);
      await status.scrollIntoViewIfNeeded();
      assert.ok(await status.isVisible());
      assert.deepEqual((await cardEvents(page)).map(e => [e.midi, e.gmSoundfont ?? nylon]), [
        [60, nylon], [64, nylon], [67, nylon], [60, piano], [64, piano], [67, piano],
      ]);
      assert.equal((await mix(page)).tracks.find(t => t.id === chordId).gmSoundfont, nylon);
      assert.equal((await mix(page)).diagnostics.filter(d => d.missingShape).length, 1);
      await openMixer(page);
      await mute(page, bassId);
      await volume(page, chordId, 55);
      await closeMixer(page);
      await page.evaluate(() => reader.play());
      if (chrome === 'minimal') {
        await page.evaluate(() => reader.handle.seek(3.2));
        assert.deepEqual(await page.evaluate(() => reader.attacks), []);
        assert.equal((await mix(page)).tracks.find(t => t.id === bassId).mute, true);
        assert.equal((await mix(page)).tracks.find(t => t.id === chordId).gain, 55);
        const beforeMute = await schedule(page);
        await openMixer(page);
        await mute(page, chordId);
        await closeMixer(page);
        assert.equal((await mix(page)).tracks.find(t => t.id === chordId).mute, true);
        assert.deepEqual(await schedule(page), beforeMute);
        return;
      }
      await page.waitForFunction(() => reader.attacks.filter(attack => attack.sound === 'acoustic_guitar_nylon').length === 3);
      await page.waitForFunction(() => reader.attacks.filter(attack => attack.sound === 'acoustic_grand_piano').length === 3);
      const attacks = await page.evaluate(() => reader.attacks);
      const chordAttacks = attacks.filter(attack => [nylon, piano].includes(attack.sound));
      assert.deepEqual(chordAttacks.map(a => [a.note, a.sound]), [[60, nylon], [64, nylon], [67, nylon], [60, piano], [64, piano], [67, piano]]);
      assert.equal(new Set(chordAttacks.map(a => a.track)).size, 1);
      assert.ok(chordAttacks.every(a => Math.abs(a.gain - .55 * .8 / Math.sqrt(3)) < 1e-6));
      assert.ok(attacks.some(a => a.sound === bass && a.note === 36 && a.gain === 0));
      await openMixer(page);
      await mute(page, chordId);
      await closeMixer(page);
      for (const [at, voice] of [[.5, nylon], [3, piano]]) {
        const previous = await page.evaluate(() => reader.attacks.length);
        await page.evaluate(at => reader.handle.seek(at), at);
        // The score may have reached its end while the mixer was open.
        await page.evaluate(() => { if (!document.querySelector('.playback-line')) reader.play(); });
        await page.waitForFunction(({ previous, voice }) => reader.attacks.slice(previous).filter(a => a.sound === voice).length >= 3, { previous, voice });
        assert.ok((await page.evaluate(({ previous, voice }) => reader.attacks.slice(previous).filter(a => a.sound === voice),
          { previous, voice })).every(a => a.gain < .005));
      }
    });
  }

  for (const [failed, surviving, seek] of [[nylon, piano, 3], [piano, nylon, .5]]) {
    await readerPage(browser, port, { musicXml: twoVoices, partRoles: voices, settings: { bpm: 120 } }, async page => {
      await page.route(url => url.pathname.endsWith('/' + failed + '.json'), route => route.abort());
      const failure = page.waitForEvent('console', message => message.type() === 'warning' && message.text().includes(failed));
      await page.evaluate(() => reader.play());
      await failure;
      const previous = await page.evaluate(() => reader.attacks.length);
      await page.evaluate(at => reader.handle.seek(at), seek);
      await page.waitForFunction(({ previous, surviving }) => reader.attacks.slice(previous).some(a => a.sound === surviving),
        { previous, surviving });
      assert.ok(await page.evaluate(failed => reader.attacks.every(a => a.sound !== failed), failed));
    });
  }
  console.log('Both chromes, native sample programs, shared gain, seek, mute and isolated voice failures passed.');
}

export async function checkPendingCardChanges(browser, port) {
  for (const update of ['voice', 'bundle', 'capo']) {
    await readerPage(browser, port, { musicXml: twoVoices, partRoles: voices, settings: { bpm: 120 } }, async page => {
      await waitForCards(page);
      let requested, paused;
      const stalled = new Promise(resolve => { requested = resolve; });
      const release = new Promise(resolve => { paused = resolve; });
      await page.route(url => url.pathname.endsWith('/' + nylon + '.json'), async route => {
        requested();
        await release;
        await route.continue();
      });
      await page.evaluate(() => { void reader.play(); });
      try {
        await Promise.race([stalled, page.waitForFunction(() => reader.attacks.length).then(() => { throw Error('Attack before stalled pack'); })]);
        if (update === 'voice') await enable(page, cardRoles(voices.accompaniment.shapes, { chordVoice: 'piano' }));
        if (update === 'bundle') await enable(page, cardRoles(cardBundle({ xml: twoVoices })));
        if (update === 'capo') await page.evaluate(() => reader.render({ settings: { bpm: 120, capo: 2 } }));
        await page.waitForFunction(update => {
          const chords = reader.schedule?.events.filter(e => e.id === 'backing:chords');
          return chords?.length && (update === 'voice' ? chords.every(e => !e.gmSoundfont) : chords.every(e => e.gmSoundfont === 'acoustic_grand_piano'));
        }, update);
      } finally { paused(); }
      // A second Play must use the replacement schedule. The pending first Play is retired.
      await page.evaluate(() => reader.play());
      await page.waitForFunction(() => reader.attacks.some(a => a.sound === 'acoustic_grand_piano'));
      assert.ok(await page.evaluate(() => reader.attacks.every(a => a.sound !== 'acoustic_guitar_nylon')));
    });
  }
  console.log('Changing voice, bundle or capo during a stalled nylon pack load retired the stale attack.');
}

export async function checkCardOwnersAndPick(browser, port) {
  const withProfile = cardRoles(voices.accompaniment.shapes, { profile: 'flute' });
  await readerPage(browser, port, { musicXml: twoVoices, partRoles: voices, clock: true, settings: { bpm: 30 } }, async page => {
    await waitForCards(page);
    const before = await schedule(page);
    await waitForRedraw(page, () => enable(page, withProfile));
    await waitForCards(page);
    assert.deepEqual(await schedule(page), before);
    const melody = (await mix(page)).tracks.find(track => track.id === 'P1-1');
    await pickMelody(page, 'Trombone', 'Flute');
    await page.waitForFunction(() => reader.mix.tracks.some(track => track.id === 'P1-1' && track.instrument === 'trombone'));
    await waitForCards(page);
    assert.equal(melody.instrument, 'flute');
    const after = await schedule(page);
    assert.deepEqual(after.events.filter(e => e.id !== 'P1-1'), before.events.filter(e => e.id !== 'P1-1'));
    assert.deepEqual(after.harmony, before.harmony);
    assert.equal((await mix(page)).diagnostics.find(d => d.missingShape).missingShape.chord, 'C');
    await page.evaluate(() => reader.render({ settings: { bpm: 30, scorePitch: 'concert', tabTuning: [52, 57, 62, 67] } }));
    await waitForCards(page);
    assert.deepEqual(await cardEvents(page), before.events.filter(e => e.id === chordId));
  });

  const silence = cardXml.replaceAll('<kind>major</kind>', '<kind text="N.C.">none</kind>');
  const owner = twoVoices.replace('</part-list>', '<score-part id="P2"><part-name>Guitar</part-name></score-part></part-list>')
    .replace('</score-partwise>', '<part id="P2"><measure number="1"><note><rest/><duration>4</duration></note></measure></part></score-partwise>');
  for (const [xml, parts] of [[silence, { P1: { role: 'melody' } }], [owner, { P1: { role: 'melody' }, P2: { role: 'accompaniment', function: 'chords' } }]]) {
    const roles = { ...cardRoles(cardBundle({ xml })), bindings: bind(parts) };
    await readerPage(browser, port, { musicXml: xml, partRoles: roles, clock: true }, async page => {
      await page.waitForFunction(() => reader.schedule);
      assert.deepEqual(await cardEvents(page), []);
      assert.ok((await mix(page)).diagnostics.every(d => !d.missingShape));
      assert.equal(await page.locator('.shape-status').count(), xml === silence ? 1 : 0);
      assert.equal(await page.locator('.shape-status').filter({ hasText: /\S/ }).count(), 0);
    });
  }
}

export async function checkCardPlayback(browser, port) {
  await checkCardImports(browser, port);
  await checkUnreadableCardBundle(browser, port);
  await checkCardStatusRegion(browser, port);
  await checkCardVoices(browser, port);
  await checkPendingCardChanges(browser, port);
  await checkCardOwnersAndPick(browser, port);
}

export async function captureOmittedChordVoice(browser, port) {
  const omitted = { ...cardIdentity, bindings: bind({ P1: { role: 'melody' } }), accompaniment };
  return readerPage(browser, port, { musicXml: twoVoices, partRoles: omitted, persist: 'card-parity', settings: { bpm: 120 } }, async page => {
    await page.waitForFunction(() => reader.schedule);
    const text = await print(page, [1, 2, 1, 2]);
    await page.evaluate(() => reader.play());
    await page.waitForFunction(() => reader.attacks.filter(a => a.sound === 'acoustic_grand_piano').length >= 3);
    await page.evaluate(() => reader.handle.stop());
    return page.evaluate(async text => {
      const attacks = reader.attacks.map(a => [a.note, a.track, a.gain, a.sound]);
      return { text, engraving: reader.engraving(), keys: reader.keyGroups(), pdf: reader.pages.at(-1),
        mix: reader.mix, schedule: reader.schedule, parts: (await reader.record()).parts, attacks };
    }, text);
  });
}

export async function checkReaderRoles(browser, port) {
  await checkMirror(browser, port);
  await checkPrint(browser, port);
  await checkPractice(browser, port);
  await checkBindings(browser, port);
  await checkReference(browser, port);
  await checkOwnFields(browser, port);
  await checkPersistence(browser, port);
  await checkFallback(browser, port);
  await checkWrittenProfiles(browser, port);
  await checkProfilePickPlayback(browser, port);
  await checkProfilePickOctaves(browser, port);
  await checkProfilePickTransport(browser, port);
  await checkProfileOverlay(browser, port);
  await checkAuthoredLeftHand(browser, port);
  await checkProfileLevels(browser, port);
  await checkEnharmonicProfiles(browser, port);
  await checkBorrowedChordProfile(browser, port);
  await checkReferenceKeyChanges(browser, port);
  await checkSecondStaffProfilePicker(browser, port);
  await checkProfileDiagnosticVisibility(browser, port);
}
