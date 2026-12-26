import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { readerPage } from './harmony-reader.mjs';
import { choice, corpus } from './fixtures/harmony/card-vectors.mjs';
import { alternatives, denseScore, ensembleScore, hiddenHarmonyScore, importedTabScore, laterLineScore, longScore, quarterSong, repeatScore, restoreScore, rolesForTab, slashScore, vectorScore } from './fixtures/harmony/chord-tab.mjs';

const first = [[4, 0], [3, 0], [2, 0], [1, 3]];
const second = [[4, 2], [3, 4], [2, 1], [1, 7]];
const topF = [[3, 2], [2, 1], [1, 1]];
const output = process.env.CHORD_TAB_ARTIFACTS;
const screen = page => page.evaluate(() => reader.tabContent());
const updateRoles = (page, partRoles) => page.evaluate(partRoles => reader.render({ partRoles }), partRoles);
const waitForTab = page => page.waitForFunction(() => !document.querySelector('.is-painting') && document.querySelector('g.tabGrp[id^="ps-chords-tab-"]'));
const track = page => page.evaluate(() => reader.mix?.tracks.find(track => track.id === 'backing:chords'));
const selectGroups = content => content.map(({ groups, passes }) => ({ groups, passes }));

async function printTab(page, name, bars, measureStaves = false) {
  const button = page.getByRole('button', { name: 'Export PDF' });
  if (!await button.isVisible()) await page.getByRole('button', { name: 'More controls' }).click();
  const fitsBeforeOpen = await page.evaluate(() => reader.tabFits.length);
  await button.click();
  if (bars !== undefined) {
    const input = page.locator('.pdf-bars');
    await input.fill(String(bars));
    await input.blur();
  }
  const ceiling = await page.locator('.pdf-bars').inputValue();
  const paper = await page.locator('.pdf-paper').inputValue();
  await page.locator('.pdf-fit').filter({ hasText: new RegExp(`will have fewer than ${ceiling} bars on ${paper.toUpperCase()}`) }).waitFor();
  const start = await page.evaluate(() => reader.tabPages.length);
  const fit = await page.evaluate(fitsBeforeOpen =>
    reader.tabFits.length > fitsBeforeOpen ? reader.tabFits.at(-1) : undefined, fitsBeforeOpen);
  assert.ok(fit, 'preview has a fresh completed fit');
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('.pdf-save').click()]);
  await page.locator('.pdf-panel').waitFor({ state: 'detached' });
  const path = await download.path();
  const text = execFileSync('pdftotext', ['-layout', path, '-'], { encoding: 'utf8', stdio: 'pipe' });
  const content = await page.evaluate(start => reader.tabPages.slice(start).flat(), start);
  const systems = await page.evaluate(start => reader.tabSystems.slice(start).flat(), start);
  if (output && name) {
    await download.saveAs(join(output, name + '.pdf'));
    execFileSync('pdftoppm', ['-png', '-f', '1', '-l', '1', '-singlefile', path, join(output, name + '-print')], { stdio: 'pipe' });
  }
  const bbox = execFileSync('pdftotext', ['-bbox-layout', path, '-'], { encoding: 'utf8', stdio: 'pipe' });
  const words = [...bbox.matchAll(/<word xMin="([^"]+)" yMin="([^"]+)" xMax="([^"]+)" yMax="([^"]+)">([^<]+)<\/word>/g)]
    .map(([, left, top, right, bottom, word]) => ({ left: +left, top: +top, right: +right, bottom: +bottom, word }));
  return { content, text, fit, words, systems, staves: measureStaves ? rasterStaves(path) : [] };
}

function rasterStaves(path) {
  const raster = execFileSync('pdftoppm', ['-gray', '-r', '144', '-f', '1', '-l', '1', '-singlefile', path],
    { stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 4 * 1024 * 1024 });
  const header = /^P5\s+(\d+)\s+(\d+)\s+255\n/.exec(raster.toString('ascii', 0, 64));
  assert.ok(header);
  const width = Number(header[1]), height = Number(header[2]);
  const lines = [];
  for (let y = 0; y < height; y++) {
    let start = -1;
    let left = width, right = -1;
    const row = header[0].length + y * width;
    for (let x = 0; x <= width; x++) {
      if (x < width && raster[row + x] < 135) { if (start < 0) start = x; continue; }
      if (start >= 0 && x - start > width / 5) {
        left = Math.min(left, start);
        right = Math.max(right, x - 1);
      }
      start = -1;
    }
    if (right < 0) continue;
    const previous = lines.at(-1);
    if (previous?.y === y - 1) {
      previous.y = y;
      previous.left = Math.min(previous.left, left);
      previous.right = Math.max(previous.right, right);
    } else lines.push({ y, left, right });
  }
  const staves = [];
  for (const line of lines) {
    const staff = staves.at(-1);
    if (!staff || line.y - staff.at(-1).y > 13) staves.push([line]);
    else staff.push(line);
  }
  return staves.map(staff => ({
    lines: staff.length, left: Math.min(...staff.map(line => line.left)), right: Math.max(...staff.map(line => line.right)),
    height: staff.at(-1).y - staff[0].y,
  }));
}

const melodyLines = page => page.evaluate(() => [...document.querySelectorAll('.score-system')].map(system => {
  const paths = [...system.querySelectorAll('g.staff[data-n="1"] > path')].map(path => path.getBoundingClientRect());
  return {
    bars: [...system.querySelectorAll('g.measure')].map(measure => measure.id),
    height: Math.max(...paths.map(p => p.top)) - Math.min(...paths.map(p => p.top)),
    left: Math.min(...paths.map(p => p.left)), right: Math.max(...paths.map(p => p.right)),
  };
}));

async function lineLayout(browser, port, focus) {
  for (const width of focus === 'pdf-lines' ? [1280] : [390, 1280]) {
    for (const repeat of [false, true]) {
      const data = quarterSong(repeat);
      const role = (visible, print) => rolesForTab(data.xml, { ...data, face: 'ukulele', visible, print });
      const props = { musicXml: data.xml, viewport: { width, height: 820 }, partRoles: role(false, false) };
      await readerPage(browser, port, props, async page => {
        const hidden = await melodyLines(page);
        const name = (repeat ? 'repeat-song-' : 'song-') + width;
        if (output && focus !== 'pdf-lines') await page.screenshot({ path: join(output, name + '-hidden.png'), fullPage: true });
        const hiddenPdf = width === 1280 && focus !== 'screen-lines' && await printTab(page, name + '-hidden', 3, true);
        await updateRoles(page, role(true, false));
        await waitForTab(page);
        const visible = await melodyLines(page);
        console.log(name, 'stave px', visible.map(line => line.height.toFixed(1)).join(', '), 'paired hidden', hidden[0].height.toFixed(1));
        if (focus !== 'pdf-lines') {
          assert.deepEqual(visible.map(line => line.bars), hidden.map(line => line.bars), 'screen retains the written bars on each line');
          assert.ok(Math.max(...visible.map(line => line.height)) - Math.min(...visible.map(line => line.height)) <= 1, 'one screen stave height');
          for (const [index, line] of visible.entries()) {
            assert.ok(line.height >= .85 * hidden[index].height, 'stave height retains at least 85% of the paired hidden height');
            if (visible.length === 1 || index < visible.length - 1) assert.ok(Math.abs(line.right - hidden[index].right) <= 2, JSON.stringify({ name, index, actual: line, hidden: hidden[index] }) + ' screen staff endpoint');
            if (index) assert.ok(Math.abs(line.left - hidden[index].left) <= 2, 'later screen staff left endpoint');
          }
          const { label, controls } = await page.evaluate(() => ({
            label: [...document.querySelectorAll('.score-system:first-child g.label text')]
              .find(text => text.textContent.trim() === 'Chords')?.getBoundingClientRect().right,
            controls: Math.max(...[...document.querySelectorAll('.part-control button, .part-control .part-name')]
              .map(node => node.getBoundingClientRect().right)),
          }));
          assert.ok(visible[0].left > label && visible[0].left > controls, 'first staff clears the label and controls');
          if (output) await page.screenshot({ path: join(output, name + '-on.png'), fullPage: true });
        }
        if (hiddenPdf) {
          await updateRoles(page, role(true, true));
          await page.waitForFunction(() => reader.mix?.tracks.find(track => track.id === 'backing:chords')?.print);
          const printed = await printTab(page, name + '-on', 3, true);
          assert.deepEqual(hiddenPdf.fit, [3, 3, 2]);
          assert.deepEqual(printed.fit, hiddenPdf.fit, 'PDF preview holds the bars per line');
          assert.deepEqual(printed.systems, hiddenPdf.systems, 'downloaded PDF holds the bars per line');
          const melody = printed.staves.filter(staff => staff.lines === 5);
          const hiddenMelody = hiddenPdf.staves.filter(staff => staff.lines === 5);
          assert.equal(melody.length, 3, JSON.stringify(printed.staves));
          assert.equal(hiddenMelody.length, 3, JSON.stringify(hiddenPdf.staves));
          for (const [index, staff] of melody.entries()) {
            assert.ok(Math.abs(staff.right - hiddenMelody[index].right) <= 2, JSON.stringify({ index, staff, hidden: hiddenMelody[index] }) + ' PDF staff endpoint');
            if (index) assert.ok(Math.abs(staff.left - hiddenMelody[index].left) <= 2, 'later PDF staff left endpoint');
          }
        }
      });
    }
  }
}

async function shortLines(browser, port) {
  const cases = [
    { bars: 8, setting: 8, expected: [8] },
    { bars: 3, setting: 3, expected: [3], lyrics: true },
    { bars: 4, setting: 4, expected: [4], repeat: true },
    { bars: 1, setting: 'auto', expected: [1], centred: true },
    { bars: 2, setting: 'auto', expected: [2] },
    { bars: 3, setting: 'auto', expected: [2, 1] },
    { bars: 4, setting: 'auto', expected: [3, 1] },
  ];
  const results = [];
  for (const width of [768, 1280]) {
    for (const { bars, setting, expected, lyrics, repeat, centred } of cases) {
      const data = quarterSong(repeat);
      const xml = data.xml.replace(/<measure number="(\d+)">.*?<\/measure>/g, (measure, number) =>
        Number(number) > bars ? '' : lyrics ? measure.replaceAll('</note>', '<lyric><text>la</text></lyric></note>') : measure);
      const roles = visible => rolesForTab(xml, { ...data, face: 'ukulele', visible });
      await readerPage(browser, port, { musicXml: xml, viewport: { width, height: 820 }, partRoles: roles(false),
        settings: { barsPerLine: setting, noteNames: true, beatCounts: true } }, async page => {
        const written = (await melodyLines(page)).flatMap(line => line.bars);
        assert.equal(written.length, bars);
        await updateRoles(page, roles(true));
        await waitForTab(page);
        const name = `short-${width}-${bars}-${setting}`;
        const lines = await page.locator('.score-system').evaluateAll(blocks => blocks.map(block => {
          const notes = [...block.querySelectorAll('g.staff[data-n="1"] g.notehead')];
          const staffBottom = Math.max(...[...block.querySelectorAll('g.staff[data-n="1"] > path')]
            .map(path => path.getBoundingClientRect().bottom));
          const annotations = selector => [...block.querySelectorAll(selector)].map((label, index) => {
            const box = label.getBoundingClientRect();
            const head = notes[index]?.getBoundingClientRect();
            return { text: label.textContent, aligns: !!head &&
              Math.abs((box.left + box.right - head.left - head.right) / 2) <= 1 && box.top > staffBottom };
          });
          const { left, width } = block.getBoundingClientRect();
          const canvas = block.parentElement.getBoundingClientRect();
          return { systems: block.querySelectorAll('g.system').length,
            bars: [...block.querySelectorAll('g.measure')].map(measure => measure.id),
            notes: notes.length, names: annotations('.note-label'), counts: annotations('.count-label'),
            left: left - canvas.left, width, available: canvas.width,
          };
        }));
        if (output) await page.screenshot({ path: join(output, name + '.png') });
        console.log(name, 'engraved systems per block', lines.map(line => line.systems), 'written bars per block', lines.map(line => line.bars.length));
        results.push({ name, lines, written, expected, centred });
        if (repeat && lines.every(line => line.systems === 1)) {
          const groups = await tabBounds(page);
          for (const i of [2, 3]) assertWrittenGroups(groups[i], i + 1, 1, ['1×', '2×']);
        }
      });
    }
  }
  for (const { name, lines, written, expected, centred } of results) {
    assert.deepEqual(lines.map(line => line.systems), expected.map(() => 1), name + ' one engraved system per block');
    let firstBar = 0;
    for (const [index, bars] of expected.entries()) {
      const line = lines[index];
      assert.deepEqual(line.bars, written.slice(firstBar, firstBar + bars), name + ' written bar membership');
      firstBar += bars;
      assert.equal(line.notes, 4 * bars, name + ' melody notes');
      for (const [labels, text] of [[line.names, ['E', 'F', 'G', 'E']], [line.counts, ['1', '2', '3', '4']]]) {
        assert.deepEqual(labels.map(label => label.text), Array.from({ length: bars }, () => text).flat(), name + ' annotation text');
        assert.ok(labels.every(label => label.aligns), name + ' annotations follow their notes below this staff');
      }
    }
    if (centred) {
      const [line] = lines;
      assert.ok(line.width < line.available, name + ' natural width');
      assert.ok(Math.abs(line.left - (line.available - line.width) / 2) <= 2, name + ' centred natural system');
    }
  }
}

const center = box => (box.left + box.right) / 2;
const sideGap = (one, next) => next.left - one.right;

async function tabBounds(page, systemIndex = 0) {
  return page.evaluate(systemIndex => {
    const bounds = node => {
      if (!node) return null;
      const { left, right, top, bottom } = node.getBoundingClientRect();
      return { left, right, top, bottom };
    };
    const system = document.querySelectorAll('.score-system')[systemIndex];
    return [...system.querySelectorAll('g.measure')].map(measure => {
      const marks = [...measure.querySelectorAll('g.dir[id^="ps-chords-tab-"]')];
      const groups = [...measure.querySelectorAll('g.tabGrp[id^="ps-chords-tab-"]')];
      const staff = measure.querySelector('g.staff:has(g.tabGrp[id^="ps-chords-tab-"])');
      const lines = staff && [...staff.querySelectorAll(':scope > path')].map(bounds);
      const upper = bounds(staff?.previousElementSibling);
      return {
        system: bounds(system), upper, lower: lines?.[0],
        measure: lines && { left: Math.min(...lines.map(line => line.left)), right: Math.max(...lines.map(line => line.right)) },
        marks: marks.map(mark => {
          const id = mark.id.replace(/-label$/, '');
          const target = measure.querySelector('#' + id);
          const axis = measure.querySelector('#' + id + '-spacing text');
          return {
            id, group: target?.classList.contains('tabGrp') ? bounds(target) : null,
            axis: axis ? bounds(axis) : bounds(target),
            lines: [...mark.querySelectorAll('text tspan[font-size]')].map(line => ({
              ...bounds(line), size: parseFloat(getComputedStyle(line).fontSize), text: line.textContent.trim(), y: Number(line.closest('tspan[y]')?.getAttribute('y') ?? mark.querySelector('text').getAttribute('y')),
            })),
          };
        }),
        groups: groups.map(group => ({ ...bounds(group), id: group.id })),
        tabRhythm: groups.some(group => group.querySelector('.stem, .flag, .tabDurSym')),
        melodyRhythm: !!measure.querySelector('g.staff:not(:has(g.tabGrp[id^="ps-chords-tab-"])) .stem'),
      };
    });
  }, systemIndex);
}

function checkGaps({ marks, groups }) {
  for (const [index, mark] of marks.entries()) {
    if (!index) continue;
    const previous = marks[index - 1];
    assert.ok(center(mark.group ?? mark.axis) > center(previous.group ?? previous.axis), 'passes stay in written order');
    assert.ok(Math.min(...mark.lines.map(line => line.left)) > Math.max(...previous.lines.map(line => line.right)),
      `space between marker boxes ${previous.id} and ${mark.id}`);
  }
  for (const [index, group] of groups.entries()) {
    if (index) assert.ok(sideGap(groups[index - 1], group) > 1, 'space between frets');
  }
}

function checkBounds(bar) {
  checkGaps(bar);
  const { marks, groups, measure, system, upper, lower } = bar;
  for (const [index, mark] of marks.entries()) {
    for (const line of mark.lines) {
      assert.ok(Math.abs(center(line) - center(mark.group ?? mark.axis)) <= 1, 'marker centred over ' + mark.id);
      assert.ok(line.left > measure.left && line.right < measure.right, 'marker inside bar ' + mark.id);
      assert.ok(line.top >= upper.bottom - 1 && line.bottom <= lower.top + 1, 'marker row between staves ' + mark.id);
    }
    if (index) {
      const previous = marks[index - 1];
      if (mark.id.split('-').slice(0, -1).join('-') === previous.id.split('-').slice(0, -1).join('-')) {
        assert.equal(mark.lines[0].y, previous.lines[0].y, 'first marker lines share a baseline');
      }
    }
    if (mark.lines.length > 1) assert.ok(mark.lines[1].top >= mark.lines[0].bottom - 1, 'fallback below marker');
  }
  for (const group of groups) {
    assert.ok(group.left > measure.left && group.right < measure.right, 'fret box inside bar');
    assert.ok(group.left > system.left && group.right < system.right, 'fret box inside system');
  }
  assert.equal(bar.tabRhythm, false, 'Chords frets are stemless');
  assert.equal(bar.melodyRhythm, true, 'melody rhythm stays visible');
}

function printedMarkerRows(pdf, passes) {
  // Poppler reports each word in PDF points, including individual words in a marker list.
  const words = pdf.words.filter(box => box.word.endsWith('×'));
  assert.equal(words.length, passes, 'PDF contains each marker');
  const margin = 12 * 72 / 25.4;
  assert.ok(pdf.words.every(box => box.left >= margin - 1 && box.right <= 210 * 72 / 25.4 - margin + 1), 'PDF text within margins');
  return words;
}

async function spacing(browser, port) {
  let nominalAspect;
  for (const changes of [2, 4]) {
    for (const width of [390, 1280]) {
      const data = denseScore(changes, { fallback: changes === 2 });
      const roles = rolesForTab(data.xml, { ...data, face: 'ukulele' });
      const name = `dense-${changes}-${width}`;
      await readerPage(browser, port, { musicXml: data.xml, partRoles: roles, viewport: { width, height: 820 } }, async page => {
        await waitForTab(page);
        const [bar] = await tabBounds(page);
        const melody = await melodyLines(page);
        console.log(name, 'stave px', melody.map(line => line.height.toFixed(1)).join(', '));
        assert.ok(Math.max(...melody.map(line => line.height)) - Math.min(...melody.map(line => line.height)) <= 1,
          'width-limited first system and later systems share a stave size');
        if (width === 390) assert.ok(melody[0].height >= (changes === 2 ? 30 : 23), name + ' target stave size');
        assert.equal(bar.marks.length, changes * 2);
        checkBounds(bar);
        if (changes === 2) {
          const [pass, fallback] = bar.marks.at(-1).lines;
          assert.deepEqual([pass.text, fallback.text], ['2×', 'piano']);
          assert.ok(fallback.size >= .8 * pass.size, 'piano uses at least 80% of the pass marker size');
        }
        if (output) await page.screenshot({ path: join(output, name + '.png') });
        const pdf = await printTab(page, name);
        const marks = printedMarkerRows(pdf, changes * 2).sort((a, b) => a.left - b.left);
        nominalAspect = (marks[0].right - marks[0].left) / (marks[0].bottom - marks[0].top);
        assert.ok(marks.every((mark, index) => !index || sideGap(marks[index - 1], mark) > 1 && Math.abs(mark.top - marks[0].top) < .1), 'PDF marker boxes share a row with clearance');
        for (const [index, mark] of marks.entries()) {
          const fret = pdf.words.find(box => box.word === '7' && Math.abs(center(box) - center(mark)) < 1);
          if (!bar.marks[index].group) {
            const fallback = pdf.words.find(box => box.word === 'piano');
            assert.ok(fallback && Math.abs(center(fallback) - center(mark)) < 1 && fallback.top > mark.bottom, 'PDF piano line centred below marker');
            assert.ok(fallback.bottom - fallback.top >= .8 * (mark.bottom - mark.top), 'PDF piano uses at least 80% of the pass marker size');
          } else assert.ok(fret && fret.top > mark.top, 'PDF marker centred over its frets');
        }
      });
    }
  }
  const data = denseScore(4, { passes: 12, distinct: true, bars: 3 });
  const partRoles = rolesForTab(data.xml, { ...data, face: 'ukulele' });
  await readerPage(browser, port, { musicXml: data.xml, partRoles, settings: { barsPerLine: 3 }, viewport: { width: 390, height: 820 } }, async page => {
    await waitForTab(page);
    const bars = await tabBounds(page);
    assert.equal(bars.length, 3, 'explicit Vertical bar grouping');
    checkBounds(bars[0]);
    assert.equal(bars[0].marks.length, 48);
    if (output) await page.screenshot({ path: join(output, 'twelve-passes.png') });
    const pdf = await printTab(page, 'oversize-bar', undefined, true);
    assert.deepEqual(pdf.fit, [1, 2], 'PDF preview gives the oversized bar a line of its own');
    const marks = printedMarkerRows(pdf, 48).sort((a, b) => a.left - b.left);
    assert.ok(marks.every((mark, index) => !index || sideGap(marks[index - 1], mark) > .2), 'width-fitted PDF preserves marker clearance');
    const first = marks[0];
    assert.ok(Math.abs((first.right - first.left) / (first.bottom - first.top) - nominalAspect) < .01, 'PDF scales the whole system uniformly');
    const melody = pdf.staves.filter(staff => staff.lines === 5);
    assert.equal(melody.length, 2, JSON.stringify(pdf.staves));
    assert.ok(melody[0].height < melody[1].height && Math.abs(melody[1].height - 6.5 * 144 / 25.4) <= 1,
      'only the oversized PDF system changes stave height');
  });
  const small = denseScore(2, { bars: 1 });
  await readerPage(browser, port, { musicXml: small.xml, partRoles: rolesForTab(small.xml, { ...small, face: 'ukulele' }) }, async page => {
    await waitForTab(page);
    const [bar] = await tabBounds(page);
    checkBounds(bar);
    const viewport = await page.locator('.score-viewport').boundingBox();
    assert.ok(Math.abs(center(bar.system) - (viewport.x + viewport.width / 2)) < 25, 'short Auto score centred at natural width');
    assert.ok(bar.system.right - bar.system.left < viewport.width * .8);
  });
  await readerPage(browser, port, { musicXml: data.xml, partRoles, view: 'endless', viewport: { width: 390, height: 820 } }, async page => {
    await waitForTab(page);
    assert.equal((await tabBounds(page)).length, 3);
    const { scroll, client } = await page.locator('.score-viewport').evaluate(el => ({ scroll: el.scrollWidth, client: el.clientWidth }));
    assert.ok(scroll > client, 'Endless scrolls the spaced system');
  });
  console.log('Dense screen and PDF gaps, marker geometry, short-score centring, twelve passes and width fitting passed.');
}

function assertWrittenGroups(bar, number, changes, labels, missing = []) {
  const ids = Array.from({ length: changes * labels.length }, (_, index) =>
    `ps-chords-tab-${number - 1}-${Math.floor(index / labels.length)}-${index % labels.length}`);
  assert.deepEqual(bar.marks.map(mark => mark.id), ids, 'expected marker identities at the written bar');
  assert.deepEqual(bar.groups.map(group => group.id), ids.filter((_, i) => !missing.includes(i)), 'expected fret groups at the written bar');
  assert.deepEqual(bar.marks.map(mark => mark.lines[0].text), ids.map((_, i) => labels[i % labels.length]));
  checkBounds(bar);
}

async function measuredDense(browser, port, focus) {
  const cases = [];
  for (const width of [390, 768, 1280]) {
    for (const reference of [false, true]) for (const changes of [2, 4]) {
      cases.push({ width, reference, changes, face: 'ukulele' });
    }
  }
  cases.push({ width: 390, reference: false, changes: 2, face: 'guitar', zoom: 1.5, barsPerLine: 1 });
  cases.push({ width: 390, reference: true, changes: 4, face: 'guitar', zoom: 1.5 });
  for (const [width, reference, list] of [[390, false, true], [390, true, true], [768, true, false], [1280, true, true]]) {
    cases.push({ width, reference, changes: 2, face: 'ukulele', passes: list ? 4 : 6, list });
  }
  const selected = focus === 'reference-width' ? cases.filter(c => c.reference && c.width === 390 && !c.zoom && !c.passes) : cases;
  for (const { width, reference, changes, face, zoom, barsPerLine, passes, list } of selected) {
    const data = denseScore(changes, { face, passes, distinct: !!passes });
    if (passes) data.overrides = data.overrides.map(({ eventId, occurrence }, index, all) => ({
      ...all[index - occurrence + (list ? occurrence % 2 : Math.floor(occurrence / 3))], eventId, occurrence,
    }));
    const name = `measured-${changes}-${width}-${reference ? 'reference' : 'no-reference'}${passes ? list ? '-list' : '-range' : ''}${zoom ? '-zoom' : ''}`;
    await readerPage(browser, port, { musicXml: data.xml, viewport: { width, height: 820 },
      partRoles: rolesForTab(data.xml, { ...data, face, reference }), settings: { zoom, barsPerLine } }, async page => {
      await waitForTab(page);
      const [bar] = await tabBounds(page);
      const labels = passes ? list ? ['1, 3×', '2, 4×'] : ['1–3×', '4–6×'] : ['1×', '2×'];
      assertWrittenGroups(bar, 1, changes, labels);
      const melody = (await melodyLines(page)).map(line => line.height);
      assert.ok(Math.max(...melody) - Math.min(...melody) <= 1, 'one measured stave size');
      if (width === 390 && !zoom && !passes) {
        const floor = reference ? changes === 2 ? 26 : 20 : changes === 2 ? 31 : 23;
        assert.ok(melody[0] >= floor, `${name} reached ${melody[0]}, needs ${floor}`);
      }
      if (reference) {
        const sizes = await page.locator('.score-system:first-child g.label tspan[font-size]').evaluateAll(nodes =>
          Object.fromEntries(nodes.map(node => [node.textContent.trim(), parseFloat(getComputedStyle(node).fontSize)])));
        assert.ok(sizes.Chords > 0 && sizes.Chords === sizes['Chord reference'], 'both labels use the same screen font size');
      }
      console.log(name, 'stave px', melody.map(height => height.toFixed(1)).join(', '));
      if (output && width === 390) await page.screenshot({ path: join(output, name + '.png') });
    });
  }
}

async function narrowRepeat(browser, port) {
  const openRepeat = '<barline location="left"><repeat direction="forward"/></barline>';
  const closeRepeat = '<barline location="right"><repeat direction="backward"/></barline>';
  const data = quarterSong(false);
  const melody = data.xml.replace('</attributes>', '</attributes>' + openRepeat)
    .replace('</measure>', closeRepeat + '</measure>');
  const results = [];
  for (const { parts, zoom } of [{ parts: 2 }, { parts: 3 }, { parts: 6 }, { parts: 6, zoom: 4 }]) {
    const ensemble = longScore(8, parts);
    const extraDefinitions = ensemble.match(/<score-part id="P2">.*(?=<\/part-list>)/)[0];
    const extraParts = ensemble.match(/<part id="P2">.*(?=<\/score-partwise>)/)[0];
    const xml = melody.replace('</part-list>', extraDefinitions + '</part-list>')
      .replace('</score-partwise>', extraParts + '</score-partwise>');
    const overrides = [{ ...alternatives[1], eventId: 'change-0' }];
    for (const reference of [false, true]) {
      const name = `phone-320-${parts}-${reference ? 'reference' : 'no-reference'}${zoom ? '-max-zoom' : ''}`;
      await readerPage(browser, port, { musicXml: xml, settings: { zoom }, viewport: { width: 320, height: 820 },
        partRoles: rolesForTab(xml, { ...data, face: 'ukulele', parts, reference, overrides }) }, async page => {
        await waitForTab(page);
        const [bar] = await tabBounds(page);
        const screenFit = await page.evaluate(() => {
          const viewport = document.querySelector('.score-viewport');
          const measure = viewport.querySelector('.score-system g.measure');
          const dotRows = [...measure.querySelectorAll('g.barLine')].map(line => [...line.querySelectorAll('use')]
            .filter(node => node.getAttribute('xlink:href')?.startsWith('#E044-'))
            .map(dot => {
              const { left, right } = dot.getBoundingClientRect();
              return { left, right };
            })).filter(row => row.length);
          return { overflow: viewport.scrollWidth - viewport.clientWidth,
            right: viewport.getBoundingClientRect().right,
            dotRows,
          };
        });
        if (output) await page.screenshot({ path: join(output, name + '.png') });
        assert.equal(bar.marks.length, 2, name + ' two pass markers');
        assert.equal(bar.groups.length, 2, name + ' two fret groups');
        const markerGap = sideGap(bar.marks[0].lines[0], bar.marks[1].lines[0]);
        const fretGap = sideGap(...bar.groups);
        assert.equal(screenFit.dotRows.length, 2, name + ' opening and closing repeat barlines');
        const [leftDots, rightDots] = screenFit.dotRows;
        const dotGap = Math.min(...leftDots.map(dot => sideGap(dot, bar.groups[0])),
          ...rightDots.map(dot => sideGap(bar.groups[1], dot)));
        console.log(name, 'marker/fret/dot gaps', [markerGap, fretGap, dotGap].map(gap => gap.toFixed(2)).join('/'),
          'repeat dots', leftDots.length + rightDots.length, 'overflow', screenFit.overflow);
        results.push({ name, bar, screenFit, leftDots, rightDots, dotGap });
      });
    }
  }
  for (const { name, bar, screenFit, leftDots, rightDots, dotGap } of results) {
    assertWrittenGroups(bar, 1, 1, ['1×', '2×']);
    assert.ok(leftDots.length >= 2 && rightDots.length >= 2, name + ' repeat dots on both edges');
    assert.ok(dotGap > 0, name + ' clearance from repeat dots');
    assert.ok(bar.system.right <= screenFit.right && screenFit.overflow === 0, name + ' no horizontal overflow');
  }
}

async function measuredPrint(browser, port) {
  const data = denseScore(4, { fallback: true, bars: 4, passes: 6, distinct: true });
  data.xml = data.xml.replace(/(<measure number="1">)(<attributes>.*?<\/attributes>)(.*?)(<\/measure>)(.*<measure number="4">).*?(<\/measure>)/,
    '$1$2<note><rest/><duration>4</duration><type>whole</type></note>$4$5$3$6');
  const roles = (visible, print) => rolesForTab(data.xml, { ...data, face: 'ukulele', reference: true, visible, print });
  await readerPage(browser, port, { musicXml: data.xml, partRoles: roles(false, false) }, async page => {
    const hidden = await printTab(page, undefined, 3, true);
    await updateRoles(page, roles(true, true));
    await waitForTab(page);
    const shown = await printTab(page, 'piano-reference', 3, true);
    assert.deepEqual(shown.fit, [3, 1]);
    assert.deepEqual(shown.systems, [3, 1]);
    const markers = printedMarkerRows(shown, 20).sort((a, b) => a.left - b.left);
    assert.ok(markers.every((mark, i) => !i || sideGap(markers[i - 1], mark) > 1));
    const labels = ['Chords', 'Chord', 'reference'].map(word => shown.words.find(box => box.word === word));
    assert.ok(labels.every(Boolean), 'PDF includes both staff labels');
    const labelSizes = labels.map(label => label.bottom - label.top);
    assert.ok(Math.max(...labelSizes) - Math.min(...labelSizes) < .05, 'PDF staff labels use the same font size');
    const previous = hidden.staves.filter(staff => staff.lines === 5).at(-1);
    const final = shown.staves.filter(staff => staff.lines === 5).at(-1);
    assert.ok(final.right > previous.right + 2, 'the wider shown last system keeps its safe print extent');
    console.log('PDF final line keeps its safe extent with piano fallback and reference labels.');
  });
}

async function measuredLater(browser, port) {
  const data = laterLineScore();
  await readerPage(browser, port, { musicXml: data.xml, viewport: { width: 390, height: 820 },
    partRoles: rolesForTab(data.xml, { ...data, face: 'ukulele', parts: 2 }), inspectLines: true,
    chunkBudget: 9, settings: { barsPerLine: 1, zoom: 1.5 } }, async page => {
    assert.equal(await page.evaluate(() => reader.chunkedImport), true);
    for (const [number, changes] of [[5, 2], [2, 4]]) {
      const system = page.locator('.score-system').nth(number - 1);
      await system.evaluate(node => node.scrollIntoView({ block: 'center' }));
      await system.locator('g.measure g.tabGrp').first().waitFor({ state: 'attached' });
      const bars = await tabBounds(page, number - 1);
      assert.equal(bars.length, 1, 'explicit written grouping');
      assertWrittenGroups(bars[0], number, changes, ['1×', '2×']);
      if (output && number === 5) await page.screenshot({ path: join(output, 'measured-later-chunk.png') });
    }
    const widths = await page.evaluate(() => reader.measuredLines.filter(line => [2, 5].includes(line.page)));
    const [early, late] = widths;
    assert.deepEqual(widths.map(line => line.page), [2, 5]);
    assert.ok(early.estimate > late.estimate && early.width < late.width, 'later width rankings differ: ' + JSON.stringify(widths));
    console.log('Forced chunks, conflicting width rankings:', widths);
  });
}

async function verticalBoundary(browser, port) {
  const score = denseScore(2, { fallback: true });
  await readerPage(browser, port, { musicXml: score.xml, partRoles: rolesForTab(score.xml, { ...score, face: 'ukulele' }),
    viewport: { width: 390, height: 820 } }, async page => {
    await waitForTab(page);
    const staves = await melodyLines(page);
    assert.ok(staves[0].height < 39, 'Vertical Auto reserves the Chords label in the common fit');
  });
}

async function commonHeight(browser, port) {
  const score = denseScore(4);
  await readerPage(browser, port, { musicXml: score.xml, partRoles: rolesForTab(score.xml, { ...score, face: 'ukulele' }),
    viewport: { width: 390, height: 820 } }, async page => {
    await waitForTab(page);
    const [first, next] = await melodyLines(page);
    assert.ok(first.height >= 23 && first.height < 36, 'the dense first system limits the common fit');
    assert.ok(Math.abs(first.height - next.height) <= 1, 'width-limited first system and later systems share a stave size');
  });
}

async function denseGap(browser, port) {
  for (const [changes, passes, view] of [[4, 2, undefined], [4, 12, 'endless']]) {
    const score = denseScore(changes, { passes, fallback: passes === 2, bars: 1, distinct: passes > 2 });
    if (passes > 2) {
      score.overrides = score.overrides.map(({ eventId, occurrence }, index) => ({
        ...score.overrides[index - occurrence + occurrence % 2], eventId, occurrence,
      }));
    }
    await readerPage(browser, port, { musicXml: score.xml, partRoles: rolesForTab(score.xml, { ...score, face: 'ukulele' }),
      view, viewport: { width: 390, height: 820 } }, async page => {
      await waitForTab(page);
      const [bar] = await tabBounds(page);
      assert.equal(bar.marks.length, changes * 2);
      checkGaps(bar);
    });
  }
}

async function printBoundary(browser, port) {
  const score = denseScore(4, { passes: 5, distinct: true, bars: 4 });
  score.xml = score.xml.replace('<measure number="4">', '<measure number="4"><barline location="left"><bar-style>light-light</bar-style></barline>');
  await readerPage(browser, port, { musicXml: score.xml, partRoles: rolesForTab(score.xml, { ...score, face: 'ukulele' }) }, async page => {
    await page.getByRole('button', { name: 'Export PDF' }).click();
    await page.locator('.pdf-paper').selectOption('letter');
    await page.getByText(/will have fewer than/).waitFor();
    assert.deepEqual(await page.evaluate(() => reader.tabFits.at(-1)), [3, 1], 'PDF preflight reserves the Poppins marker bounds');
  });
}

async function vectors(browser, port) {
  const cases = [
    ['guitar-top3', vectorScore, {}, {}, [[[3, 0], [2, 1], [1, 0]], [[3, 0], [2, 0], [1, 1]], topF]],
    ['guitar', vectorScore, {}, {}, [[], [], [[6, 1], [5, 3], [4, 3], [3, 2], [2, 1], [1, 1]]]],
    ['ukulele', vectorScore, {}, {}, [[[4, 5], [3, 2], [2, 3], [1, 1]], [], []]],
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
      assert.equal(await page.locator('g.tabGrp[id^="ps-chords-tab-"] :is(.stem,.flag,.tabDurSym)').count(), 0, 'agreed frets have no stems or flags');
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
          passes: ['1×', fallback ? '2× piano' : '2×'],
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
        assert.match(pdf.text, /1×/);
        assert.match(pdf.text, /2×/);
        if (fallback) assert.match(pdf.text, /piano/);
      });
    }
  }
  await readerPage(browser, port, {
    musicXml: restoreScore, clock: true, partRoles: rolesForTab(restoreScore), settings: { zoom: .5 },
  }, async page => {
    await waitForTab(page);
    const restored = { groups: [[[3, 0], [2, 1], [1, 0]], topF], passes: ['1×', '2×'] };
    assert.deepEqual(selectGroups(await screen(page))[2], restored, 'carried C and restored F at unmarked repeat start');
    assert.deepEqual(selectGroups((await printTab(page)).content)[2], restored, 'carried and restored chords in the PDF');
  });
  const withoutCarry = restoreScore.replace(/<harmony id="chord-C">.*?<\/harmony>/, '');
  const repeatCases = [
    [repeatScore.replace('direction="backward"', 'direction="backward" times="4"'), 'ukulele',
      [...alternatives, { ...alternatives[1], occurrence: 3 }], 0, ['1, 3×', '2, 4×']],
    [repeatScore.replace('direction="backward"', 'direction="backward" times="4"'), 'ukulele',
      [alternatives[0], { ...alternatives[1], occurrence: 3 }], 0, ['1–3×', '4×']],
    [withoutCarry, 'guitar-top3', [], 2, ['1× silent', '2×']],
  ];
  for (const [xml, face, overrides, bar, passes] of repeatCases) {
    const cards = face === 'ukulele' ? [choice('C', corpus.cUke)] : undefined;
    await readerPage(browser, port, { musicXml: xml, partRoles: rolesForTab(xml, { face, overrides, cards }) }, async page => {
      await waitForTab(page);
      const content = (await screen(page))[bar];
      assert.deepEqual(content.passes, passes, 'pass labels follow their written change');
      const pdf = await printTab(page);
      assert.deepEqual(pdf.content[bar], content, 'PDF retains ranges, lists and silent alternatives');
      if (xml === withoutCarry) {
        assert.deepEqual(content.groups, [topF], 'only the second pass has frets');
        const marker = page.locator('g.dir[id^="ps-chords-tab-2-"]').filter({ hasText: 'silent' });
        const [pass, fallback] = await marker.locator('tspan[font-size]').evaluateAll(lines =>
          lines.map(line => parseFloat(getComputedStyle(line).fontSize)));
        assert.ok(fallback >= .8 * pass, 'silent uses at least 80% of the pass marker size');
        const [mark, word] = ['1×', 'silent'].map(text => pdf.words.find(box => box.word === text));
        assert.ok(word && mark && word.bottom - word.top >= .8 * (mark.bottom - mark.top), 'PDF silent uses at least 80% of the pass marker size');
      } else assert.deepEqual(content.groups, [first, second], 'groups stay associated with the compressed pass markers');
    });
  }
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
    await page.getByRole('button', { name: 'Track mixer' }).click();
    await page.getByRole('button', { name: 'Show Chords' }).click();
    await page.getByRole('button', { name: 'Close track mixer' }).click();
    await waitForTab(page);
    await page.evaluate(() => reader.play());
    await page.waitForFunction(() => reader.attacks.filter(event => event.sound === 'acoustic_guitar_nylon').length >= 6);
    assert.deepEqual(await attacks(), [55, 60, 64, 55, 60, 64], 'a visible staff adds no attacks at playback start');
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
    assert.deepEqual((await screen(page))[0].staves, [1, 101, 103, 3, 2], 'five engraved staves in Both');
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

async function staffOrder(browser, port) {
  for (const [tabView, reference, hidden, grand, expected] of [
    ['notation', false, false, false, [1, 103, 2]],
    ['notation', true, false, false, [1, 103, 3, 2]],
    ['tab', false, false, false, [101, 103, 2]],
    ['tab', true, false, false, [101, 103, 3, 2]],
    ['both', false, false, false, [1, 101, 103, 2]],
    ['both', true, false, false, [1, 101, 103, 3, 2]],
    ['both', false, true, false, [103, 2]],
    ['both', true, true, false, [103, 2]],
    ['notation', false, false, true, [1, 2, 104, 3]],
    ['notation', true, false, true, [1, 2, 104, 4, 3]],
  ]) {
    const xml = ensembleScore(grand);
    const partRoles = rolesForTab(xml, { reference, parts: 2 });
    if (hidden) Object.assign(partRoles.bindings.parts.P1, { visible: false, print: false });
    await readerPage(browser, port, { musicXml: xml, partRoles, settings: { tabView }, viewport: { width: 1280, height: 1000 } }, async page => {
      await waitForTab(page);
      assert.deepEqual((await screen(page))[0].staves, expected, 'Chords follows the bound melody representations');
      const name = grand && reference ? 'grand-staff-order' : undefined;
      if (name && output) await page.screenshot({ path: join(output, name + '.png') });
      assert.deepEqual((await printTab(page, name)).content[0].staves, expected, 'PDF follows the same staff order');
    });
  }
  const xml = importedTabScore();
  const partRoles = rolesForTab(xml, { parts: 2 });
  await readerPage(browser, port, { musicXml: xml, partRoles, settings: { tabView: 'both' } }, async page => {
    await waitForTab(page);
    assert.deepEqual((await screen(page))[0].staves, [1, 2, 104, 3], 'Chords follows imported melody TAB');
    assert.deepEqual((await printTab(page)).content[0].staves, [1, 2, 104, 3]);
  });
  console.log('Staff order passed for notation, TAB and Both, with reference, hidden melody and a grand staff.');
}

async function practice(browser, port) {
  const xml = ensembleScore();
  const partRoles = rolesForTab(xml, { visible: null, print: null, parts: 2 });
  const preset = { ...partRoles, practice: { targets: [{ partId: 'P1' }] } };
  const mixer = page => page.getByRole('button', { name: 'Track mixer' }).click();
  const closeMixer = page => page.getByRole('button', { name: 'Close track mixer' }).click();
  await readerPage(browser, port, { musicXml: xml, partRoles }, async page => {
    await mixer(page);
    const row = page.locator('.mixer-track[data-track-id="backing:chords"]');
    assert.match(await row.locator('.mixer-backing-voice span').innerText(), /guitar/i);
    await row.getByRole('button', { name: 'Show Chords' }).click();
    await row.locator('.mixer-print-button').click();
    await closeMixer(page);
    await waitForTab(page);
    for (const [roles, visible, print, practicing] of [
      [preset, false, false, true],
      ...['visible', 'print'].map(field => [{ ...preset, bindings: { ...preset.bindings,
        generated: { chords: { ...preset.bindings.generated.chords, [field]: true } } } }, field === 'visible', field === 'print', true]),
      [partRoles, true, true, false],
    ]) {
      const before = await page.evaluate(() => reader.mixes.length);
      await updateRoles(page, roles);
      await page.waitForFunction(before => reader.mixes.length > before, before);
      const chords = await track(page);
      assert.deepEqual([chords.visible, chords.print], [visible, print], 'practice resolves Show and Print separately');
      await page.waitForFunction(visible => !document.querySelector('.is-painting')
        && !!document.querySelector('g.tabGrp[id^="ps-chords-tab-"]') === visible, visible);
      assert.equal((await screen(page))[0].staves.includes(103), visible, 'practice screen override');
      const pdf = await printTab(page);
      assert.equal(pdf.content[0].staves.includes(103), print, 'practice print override');
      await mixer(page);
      assert.equal(await row.locator('.mixer-visibility-button, .mixer-print-button').count(), practicing ? 0 : 2);
      await closeMixer(page);
    }
  });
  console.log('Practice suppresses Show and Print session edits independently, permits host overrides and restores both choices on exit.');
}

async function chordNames(browser, port) {
  const xml = hiddenHarmonyScore(13);
  const partRoles = rolesForTab(xml, { only: true, cards: [choice('G/D', corpus.fTop, 2, 'D')] });
  const expected = ['G/D', 'B'];
  const visibleNames = page => page.evaluate(() => [...document.querySelectorAll('g.measure')].map(measure =>
    [...measure.querySelectorAll('g.harm:not([id$="-spacing"])')].map(harm => harm.textContent.trim())));
  await readerPage(browser, port, {
    musicXml: xml, partRoles, settings: { chordSymbols: true, semitones: 2, capo: 2, barsPerLine: 1 },
    chunkBudget: 5, viewport: { width: 1280, height: 850 },
  }, async page => {
    await waitForTab(page);
    assert.deepEqual((await visibleNames(page))[0], expected, 'Chords-only chord names include the missing shape');
    assert.equal((await screen(page))[0].groups.length, 1);
    assert.ok(await page.evaluate(() => reader.chunkedImport));
    await page.evaluate(() => reader.handle.seekToMeasure(12));
    await page.waitForFunction(() => document.querySelector('.score-system[data-first-measure="13"] g.harm:not([id$="-spacing"])'));
    if (output) await page.screenshot({ path: join(output, 'chords-only-missing-shape.png') });
    const pdf = await printTab(page, 'chords-only-missing-shape');
    assert.equal(pdf.words.filter(word => word.word === expected[0]).length, 2);
    assert.equal(pdf.words.filter(word => word.word === expected[1]).length, 2);
    const anchors = await page.evaluate(({ expected }) => {
      const extract = ({ mei }) => [...new DOMParser().parseFromString(mei, 'application/xml').querySelectorAll('measure')].flatMap(measure =>
        [...measure.querySelectorAll('harm:not([color])')].filter(harm => expected.includes(harm.textContent.trim())).map(harm =>
          [measure.getAttribute('n'), harm.getAttribute('staff'), harm.getAttribute('tstamp'), harm.textContent.trim()]));
      return Object.fromEntries(['screen', 'pdf'].map(type => [type, [...new Map(reader.chordViews.filter(view => view.type === type)
        .flatMap(extract).map(row => [row.join(':'), row])).values()]]));
    }, { expected });
    const wanted = ['1', '13'].flatMap(bar => [[bar, '102', '1', expected[0]], [bar, '102', '2', expected[1]]]);
    for (const type of ['screen', 'pdf']) assert.deepEqual(anchors[type], wanted, 'names stay on Chords at the authored bars and beats');
    await page.evaluate(() => reader.render({ settings: { chordSymbols: false, semitones: 2, capo: 2, barsPerLine: 1 } }));
    await page.waitForFunction(() => !document.querySelector('.is-painting') && !document.querySelector('g.harm:not([id$="-spacing"])'));
    assert.doesNotMatch((await printTab(page)).text, /G\/D/);
    const visible = structuredClone(partRoles);
    Object.assign(visible.bindings.parts.P1, { visible: true, print: true });
    await page.evaluate(input => reader.render(input), { partRoles: visible, settings: { tabView: 'tab', chordSymbols: true, semitones: 2, capo: 2, barsPerLine: 1 } });
    await page.waitForFunction(() => !document.querySelector('.is-painting') && document.querySelector('g.staff[data-n="101"]'));
    assert.deepEqual((await visibleNames(page))[0], expected, 'melody TAB gets one set of names');
    assert.equal((await printTab(page)).text.split(expected[0]).length - 1, 2);
  }, undefined, async page => {
    await observeModule(page, '/lib/verovio.worker.ts', 'load(target, data, options);', `
      self.postMessage({chordView: {type: 'screen', mei: data}});
    `);
    await observeModule(page, '/lib/pdf/engrave.worker.ts', 'load(plannedMei, widthFit ?', `
      const post = self.postMessage.bind(self);
      self.postMessage = data => post({...data, chordView: {type: 'pdf', mei: plannedMei}});
    `);
  });
  console.log('Chords-only symbols keep their spelling, staff and authored position in a later chunk and PDF.');
}

export async function checkChordsTab(browser, port, focus = '') {
  if (output) await mkdir(output, { recursive: true });
  if (!focus || focus === 'vectors') await vectors(browser, port);
  if (!focus || focus === 'repeats') await repeatPasses(browser, port);
  if (!focus || focus === 'visibility') await visibility(browser, port);
  if (!focus || focus === 'audio') await audioHold(browser, port);
  if (!focus || focus === 'counts') await countStaves(browser, port);
  if (!focus || focus === 'spacing') await spacing(browser, port);
  if (!focus || focus === 'screen-lines' || focus === 'pdf-lines') await lineLayout(browser, port, focus);
  if (!focus || focus === 'short-lines') await shortLines(browser, port);
  if (!focus || focus === 'narrow-repeat') await narrowRepeat(browser, port);
  if (!focus || focus === 'measured-dense' || focus === 'reference-width') await measuredDense(browser, port, focus);
  if (!focus || focus === 'measured-print') await measuredPrint(browser, port);
  if (!focus || focus === 'measured-later') await measuredLater(browser, port);
  if (!focus || focus === 'gap') await denseGap(browser, port);
  if (!focus || focus === 'vertical-boundary') await verticalBoundary(browser, port);
  if (!focus || focus === 'common-height') await commonHeight(browser, port);
  if (!focus || focus === 'print-boundary') await printBoundary(browser, port);
  if (!focus || focus === 'order') await staffOrder(browser, port);
  if (!focus || focus === 'practice') await practice(browser, port);
  if (!focus || focus === 'names') await chordNames(browser, port);
}
