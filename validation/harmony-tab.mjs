import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { readerPage } from './harmony-reader.mjs';
import { choice, corpus } from './fixtures/harmony/card-vectors.mjs';
import { alternatives, longScore, repeatScore, restoreScore, rolesForTab, slashScore, vectorScore } from './fixtures/harmony/chord-tab.mjs';

const first = [[4, 0], [3, 0], [2, 0], [1, 3]];
const second = [[4, 2], [3, 4], [2, 1], [1, 7]];
const topF = [[3, 2], [2, 1], [1, 1]];
const output = process.env.CHORD_TAB_ARTIFACTS;
const screen = page => page.evaluate(() => reader.tabContent());
const updateRoles = (page, partRoles) => page.evaluate(partRoles => reader.render({ partRoles }), partRoles);
const waitForTab = page => page.waitForFunction(() => !document.querySelector('.is-painting') && document.querySelector('g.tabGrp[id^="ps-chords-tab-"]'));
const track = page => page.evaluate(() => reader.mix?.tracks.find(track => track.id === 'backing:chords'));
const selectGroups = content => content.map(({ groups, passes }) => ({ groups, passes }));

async function printTab(page, name) {
  const button = page.getByRole('button', { name: 'Export PDF' });
  if (!await button.isVisible()) await page.getByRole('button', { name: 'More controls' }).click();
  await button.click();
  await page.getByText(/will have fewer than/).waitFor();
  const start = await page.evaluate(() => reader.tabPages.length);
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('.pdf-save').click()]);
  await page.locator('.pdf-panel').waitFor({ state: 'detached' });
  const path = await download.path();
  const text = execFileSync('pdftotext', ['-layout', path, '-'], { encoding: 'utf8', stdio: 'pipe' });
  const content = await page.evaluate(start => reader.tabPages.slice(start).flat(), start);
  if (output && name) {
    await download.saveAs(join(output, name + '.pdf'));
    execFileSync('pdftoppm', ['-png', '-f', '1', '-l', '1', '-singlefile', path, join(output, name + '-print')], { stdio: 'pipe' });
  }
  return { content, text };
}

async function vectors(browser, port) {
  const cases = [
    ['guitar-top3', vectorScore, {}, {}, [[[3, 0], [2, 1], [1, 0]], [[3, 0], [2, 0], [1, 1]], topF]],
    ['guitar', vectorScore, {}, {}, [[], [], [[6, 1], [5, 3], [4, 3], [3, 2], [2, 1], [1, 1]]]],
    ['ukulele', vectorScore, {}, {}, [first, [], []]],
    ['guitar-top3', slashScore, { cards: [choice('F/C', corpus.fTop)] }, {}, [topF]],
    ['guitar-top3', slashScore, { cards: [choice('G/D', corpus.fTop, 2, 'D')] }, { semitones: 2, capo: 2 }, [topF]],
  ];
  for (const [face, xml, rules, settings, expected] of cases) {
    await readerPage(browser, port, {
      musicXml: xml, clock: true, partRoles: rolesForTab(xml, { face, ...rules }),
      settings: { ...settings, zoom: .5, chordSymbols: true },
    }, async page => {
      await waitForTab(page);
      const view = await screen(page);
      const pdf = await printTab(page);
      assert.deepEqual({
        screen: view.map(({ groups }) => groups[0] ?? []),
        pdf: pdf.content.map(({ groups }) => groups[0] ?? []),
      }, { screen: expected, pdf: expected }, face + ' screen and PDF courses and frets');
      assert.match(pdf.text, /Chords/);
      if (xml === slashScore) {
        const events = await page.evaluate(() => reader.schedule.events.map(event => [event.id, event.midi]));
        assert.deepEqual(events.filter(([id]) => id === 'backing:bass').map(([, midi]) => midi), [settings.capo ? 38 : 36]);
        assert.deepEqual(events.filter(([id]) => id === 'backing:chords').map(([, midi]) => midi),
          settings.capo ? [59, 62, 67] : [57, 60, 65]);
      }
    });
  }
  console.log('Chords TAB pinned courses and frets, missing shapes, slash and capo passed on screen and in PDF.');
}

async function repeatPasses(browser, port) {
  for (const width of [390, 1280]) {
    for (const fallback of [false, true]) {
      const overrides = fallback ? alternatives.slice(0, 1) : alternatives;
      await readerPage(browser, port, {
        musicXml: repeatScore, viewport: { width, height: 820 },
        partRoles: rolesForTab(repeatScore, { face: 'ukulele', cards: [], overrides }),
        settings: { barsPerLine: 1, zoom: width === 390 ? .55 : .65 },
      }, async page => {
        await waitForTab(page);
        const expected = [{
          groups: fallback ? [first] : [first, second],
          passes: ['Pass 1', fallback ? 'Pass 2 (piano)' : 'Pass 2'],
        }];
        const screenContent = selectGroups(await screen(page));
        const bounds = await page.evaluate(() => {
          const system = document.querySelector('.score-system');
          const systemBounds = system.getBoundingClientRect();
          const nodes = [...system.querySelectorAll('g.tabGrp[id^="ps-chords-tab-"] g.note text, g.dir[id^="ps-chords-tab-"] text')];
          const boxes = nodes.map(node => node.getBoundingClientRect());
          return {
            boxes: boxes.map(box => [box.x, box.y, box.width, box.height].map(Math.round)),
            system: [systemBounds.x, systemBounds.y, systemBounds.width, systemBounds.height].map(Math.round),
            inside: boxes.every(box => box.left >= systemBounds.left - 1 && box.right <= systemBounds.right + 1
              && box.top >= systemBounds.top - 1 && box.bottom <= systemBounds.bottom + 1),
            overlap: boxes.some((box, i) => boxes.slice(i + 1).some(other =>
              box.left < other.right && box.right > other.left && box.top + 1 < other.bottom && box.bottom - 1 > other.top)),
          };
        });
        assert.ok(bounds.inside && !bounds.overlap, JSON.stringify({ width, fallback, bounds }));
        if (output && !fallback) await page.screenshot({ path: join(output, 'repeat-' + width + '.png') });
        const pdf = await printTab(page, width === 1280 && !fallback ? 'repeat' : undefined);
        assert.deepEqual({ screen: screenContent, pdf: selectGroups(pdf.content) },
          { screen: expected, pdf: expected }, 'repeat screen and PDF alternatives');
        assert.match(pdf.text, /Chords/);
        assert.match(pdf.text, /Pass 1/);
        assert.match(pdf.text, fallback ? /Pass 2\s+\(piano\)/ : /Pass 2/);
      });
    }
  }
  await readerPage(browser, port, {
    musicXml: restoreScore, clock: true, partRoles: rolesForTab(restoreScore), settings: { zoom: .5 },
  }, async page => {
    await waitForTab(page);
    const restored = { groups: [[[3, 0], [2, 1], [1, 0]], topF], passes: ['Pass 1', 'Pass 2'] };
    assert.deepEqual(selectGroups(await screen(page))[2], restored, 'carried C and restored F at unmarked repeat start');
    assert.deepEqual(selectGroups((await printTab(page)).content)[2], restored, 'carried and restored chords in the PDF');
  });
  console.log('Repeat alternatives, piano fallback, and carried and restored chords at an unmarked repeat start passed.');
}

async function observeModule(page, path, before, added) {
  await page.route(url => url.pathname.endsWith(path), async route => {
    const response = await route.fetch();
    const source = await response.text();
    assert.equal(source.split(before).length, 2, 'observation point in ' + path);
    await route.fulfill({ response, body: source.replace(before, added + '\n' + before) });
  });
}

async function visibility(browser, port) {
  const xml = longScore(2, 1);
  const initial = rolesForTab(xml, { visible: false, print: false, reference: true });
  await readerPage(browser, port, { musicXml: xml, partRoles: initial, clock: true, settings: { zoom: .45 } }, async page => {
    await page.waitForFunction(() => reader.schedule);
    await page.evaluate(() => reader.play());
    const schedule = await page.evaluate(() => reader.schedule);
    for (const [visible, print] of [[false, false], [false, true], [true, false], [true, true]]) {
      await updateRoles(page, rolesForTab(xml, { visible, print, reference: true }));
      await page.waitForFunction(({ visible, print }) => {
        const track = reader.mix?.tracks.find(track => track.id === 'backing:chords');
        const tab = document.querySelector('g.tabGrp[id^="ps-chords-tab-"]');
        return track?.visible === visible && track.print === print && !!tab === visible && !document.querySelector('.is-painting');
      }, { visible, print });
      assert.deepEqual((await screen(page))[0].staves, visible ? [1, 102, 2] : [1, 2]);
      const pdf = await printTab(page);
      assert.deepEqual(pdf.content[0].staves, print ? [1, 102, 2] : [1, 2]);
      assert.equal(await page.evaluate(() => reader.mix.cursor), 'P1-1');
      assert.ok(await page.locator('.reader-note.is-playing').first().isVisible());
      assert.deepEqual(await page.evaluate(() => reader.schedule), schedule, 'cursor and harmony schedule stay authored');
    }
    for (const invalid of ['piano', 'bass']) {
      const roles = rolesForTab(xml, { face: invalid === 'piano' ? 'piano' : 'guitar-top3' });
      const id = invalid === 'piano' ? 'chords' : 'bass';
      if (invalid === 'bass') roles.bindings.generated.bass = { role: 'accompaniment', function: 'bass', visible: true, print: true };
      await updateRoles(page, roles);
      await page.waitForFunction(id => reader.mix?.diagnostics.some(item => item.target === 'generated/' + id
        && item.reason === 'Invalid generated binding'), id);
      assert.ok(await page.evaluate(id => reader.mix.tracks.every(track => track.id !== 'backing:' + id), id));
    }
  });

  for (const view of ['notation', 'tab', 'both']) {
    await readerPage(browser, port, {
      musicXml: xml, clock: true, settings: { tabView: view, zoom: .45, noteNames: true, beatCounts: true, pitchColours: true },
      partRoles: rolesForTab(xml, { only: true, reference: true }),
    }, async page => {
      await waitForTab(page);
      assert.deepEqual((await screen(page)).map(bar => bar.staves), [[102], [102]], 'Chords-only SVG staff in ' + view);
      const result = await page.evaluate(() => window.chordsTabRender);
      assert.deepEqual(result.visiblePartIds, [], 'Chords-only visiblePartIds are empty');
      assert.deepEqual(result.staffCenters, [], 'Chords-only staff centers are empty');
      assert.ok(result.sizes.every(size => Number.isFinite(size) && size > 0));
      assert.equal(await page.getByText('No visible staves.', { exact: true }).count(), 0);
      assert.equal(await page.locator('.part-control, .reader-note, .note-label').count(), 0);
      await page.evaluate(() => reader.play());
      assert.equal(await page.locator('.playback-line').count(), 0);
      assert.ok(await page.evaluate(() => reader.schedule.events.some(event => event.id === 'P1-1')));
      assert.equal(await page.evaluate(() => reader.mix.diagnostics.some(d => d.reason === 'No printable staff')), false);
      const pdf = await printTab(page, view === 'both' ? 'chords-alone' : undefined);
      assert.deepEqual(pdf.content.map(bar => bar.staves), [[102], [102]]);
      assert.match(pdf.text, /Chords/);
      assert.doesNotMatch(pdf.text, /Chord reference/);
    }, undefined, page => observeModule(page, '/lib/render.ts', 'liveResults.set(container, result);', `
      window.chordsTabRender = {visiblePartIds: result.visiblePartIds, staffCenters: result.staffCenters,
        sizes: [result.stavePx, result.staffPitchPx, result.systemHeight, result.barWidth]};
    `));
  }
  const profiled = rolesForTab(xml, { reference: true });
  profiled.accompaniment.profile = 'guitar';
  await readerPage(browser, port, {
    musicXml: xml, partRoles: profiled, settings: { tabView: 'both', zoom: .45 },
  }, async page => {
    await waitForTab(page);
    const expected = [1, 101, 102, 2];
    assert.deepEqual((await screen(page))[0].staves, expected, 'Chords TAB follows the profiled melody TAB');
    assert.deepEqual((await printTab(page)).content[0].staves, expected, 'the PDF keeps the same order');
  });
  console.log('Independent flags, Chords-only screen and PDF in all melody modes, authored visibility, and piano and bass refusals passed.');
}

async function audioHold(browser, port) {
  const xml = longScore(2, 1).replace('<part-name>Guitar', '<part-name>Flute');
  const roles = rolesForTab(xml, { visible: null, print: null, cards: [choice('C', corpus.cTop)] });
  await readerPage(browser, port, {
    musicXml: xml, partRoles: roles, persist: 'chords-tab-hold', settings: { bpm: 30, zoom: .5 },
  }, async page => {
    await page.waitForFunction(() => reader.schedule);
    assert.equal((await track(page)).visible, false);
    assert.equal((await track(page)).print, false);
    const before = await page.evaluate(async () => ({ schedule: reader.schedule, parts: (await reader.record()).parts }));
    await page.evaluate(() => reader.play());
    await page.waitForFunction(() => reader.attacks.filter(attack => attack.sound === 'acoustic_guitar_nylon').length >= 3);
    const attacks = () => page.evaluate(() => reader.attacks.filter(attack => attack.sound === 'acoustic_guitar_nylon').map(attack => attack.note));
    assert.deepEqual(await attacks(), [55, 60, 64], 'one native attack per Chords pitch');
    await page.getByRole('button', { name: 'Track mixer' }).click();
    await page.getByRole('button', { name: 'Show Chords' }).click();
    await page.getByRole('button', { name: 'Print Chords' }).click();
    await page.getByRole('button', { name: 'Close track mixer' }).click();
    await waitForTab(page);
    assert.equal((await track(page)).print, true);
    await page.getByRole('button', { name: 'Track mixer' }).click();
    await page.getByRole('button', { name: 'Hide Chords' }).click();
    await page.getByRole('button', { name: 'Close track mixer' }).click();
    await page.waitForFunction(() => !document.querySelector('g.tabGrp[id^="ps-chords-tab-"]') && !document.querySelector('.is-painting'));
    assert.deepEqual(await attacks(), [55, 60, 64], 'show, print and hide leave the native hold intact');
    assert.ok(await page.locator('.reader-note.is-playing').first().isVisible());
    assert.deepEqual(await page.evaluate(async () => ({ schedule: reader.schedule, parts: (await reader.record()).parts })), before);
    await page.evaluate(() => reader.handle.stop());
  });
  console.log('The mixer changes Chords visibility and print during a native hold without extra attacks or saved fields.');
}

async function countStaves(browser, port) {
  const observed = {};
  const xml = longScore(12, 2);
  await readerPage(browser, port, {
    musicXml: xml, partRoles: rolesForTab(xml, { reference: true, parts: 2 }), chunkBudget: 20,
    settings: { tabView: 'both', barsPerLine: 1, zoom: .45 },
  }, async page => {
    await page.waitForFunction(() => reader.chunkRenders.some(chunk => chunk.start === 0)
      && !document.querySelector('.is-painting') && document.querySelector('.score-system svg'));
    assert.deepEqual((await screen(page))[0].staves, [1, 101, 2, 103, 3], 'five engraved staves in Both');
    const firstLoad = await page.evaluate(() => reader.chunkRenders.find(chunk => chunk.start === 0));
    observed.firstChunk = firstLoad.measures;
  }, undefined, page => observeModule(page, '/lib/verovio.worker.ts', 'load(target, data, options);', `
    if (documentKey.length === 3 && view.tab?.chords)
      self.postMessage({tabChunk: {start: documentKey[1],
        measures: [...data.matchAll(/<measure\\b[^>]* xml:id="reader-m(\\d+)"/g)].map(match => Number(match[1]))}});
  `));

  for (const [parts, bars, both, reference] of [[2, 161, true, true], [10, 160, false, false]]) {
    const musicXml = longScore(bars, parts);
    await readerPage(browser, port, {
      musicXml, partRoles: rolesForTab(musicXml, { parts, reference }), view: 'endless', chunkBudget: 480,
      settings: { tabView: both ? 'both' : 'notation', zoom: .3 },
    }, async page => {
      await waitForTab(page);
      assert.ok(await page.evaluate(() => reader.chunkedImport));
      const firstSystem = page.locator('.score-system').first();
      observed['endless ' + parts] = await firstSystem.locator('g.measure').count();
      if (parts === 10) {
        const off = rolesForTab(musicXml, { parts, visible: false, print: false });
        await updateRoles(page, off);
        await page.waitForFunction(() => !document.querySelector('.is-painting') && !document.querySelector('g.tabGrp[id^="ps-chords-tab-"]'));
        assert.equal(await firstSystem.locator('g.measure').count(), 160, 'legacy 160-bar single system');
      }
    });
  }
  assert.deepEqual(observed, { firstChunk: [1, 2, 3, 4, 5], 'endless 2': 96, 'endless 10': 40 },
    'first render chunk has four core systems and one overlap measure, and Endless uses the engraved staff count');
  console.log('Real render chunk core, five-staff Endless sizing and ten-staff boundary passed.');
}

export async function checkChordsTab(browser, port, focus = '') {
  if (output) await mkdir(output, { recursive: true });
  if (!focus || focus === 'vectors') await vectors(browser, port);
  if (!focus || focus === 'repeats') await repeatPasses(browser, port);
  if (!focus || focus === 'visibility') await visibility(browser, port);
  if (!focus || focus === 'audio') await audioHold(browser, port);
  if (!focus || focus === 'counts') await countStaves(browser, port);
}
