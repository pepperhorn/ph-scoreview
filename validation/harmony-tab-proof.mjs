import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const port = 5549;
const output = process.argv[2];
if (output) await mkdir(output, { recursive: true });

function replace(source, before, after) {
  assert.ok(source.includes(before), 'Proof hook missing: ' + before);
  return source.replace(before, after);
}

// The server supplies a fixed engraving payload to the real reader and PDF overlay.
const plugin = {
  name: 'harmony-tab-proof',
  enforce: 'pre',
  transformIndexHtml: {
    order: 'pre',
    handler(html, { path }) {
      if (path !== '/validation/harmony-reader.html') return html;
      return replace(html, 'text: svg.documentElement.textContent, engraving:', `
        text: svg.documentElement.textContent,
        proofStaves: [...(svg.querySelector('g.measure')?.querySelectorAll('g.staff') ?? [])].map(staff => Number(staff.dataset.n)),
        proofFrets: [...svg.querySelectorAll('g.staff[data-n="90"] g.tabGrp')].map(group =>
          [...group.querySelectorAll('g.note')].map(note => note.textContent.trim())),
        engraving:`);
    },
  },
  transform(source, id) {
    if (id.endsWith('/lib/transpose.ts')) {
      return replace(source, 'return { interval: pitchView?', "return { proofTab: score.title.startsWith('T9 TAB proof'), interval: pitchView?");
    }
    if (id.endsWith('/components/PdfOverlay.tsx')) {
      const gate = 'if (printable && !printable.length) return;';
      const allowTab = replace(source, gate, `
  const tabAlone = score.title.startsWith('T9 TAB proof') && printable && !printable.length;
  if (printable && !printable.length && !tabAlone) return;`);
      const verifyMapping = replace(allowTab, 'if (printable) {', 'if (printable && !tabAlone) {');
      return replace(verifyMapping, 'hiddenStaves: planned.hiddenStaves,',
        'hiddenStaves: tabAlone ? info.staffDefs.map(def => def.n) : planned.hiddenStaves,');
    }
    if (id.endsWith('/lib/tab/tab-parts.ts')) {
      // Register the standalone TAB in the worker's existing generated-staff count.
      return replace(source, '  return plan;\n}', `
  if (score.title === 'T9 TAB proof with TAB plan') {
    plan.spec ??= { generate: [], retarget: {}, tuning: options.tuning, capo: options.capo, fixed: true };
    plan.spec.generate.push('90');
    plan.added.push('90');
  }
  return plan;
}`);
    }
    if (id.endsWith('/lib/notation/mei-view.ts')) {
      return replace(source, 'export function buildViewMei(', 'function buildAuthoredView(') + `
export function buildViewMei(mei, spec, limit, offset) {
  let view = buildAuthoredView(mei, spec, limit, offset);
  if (!spec.spelling?.proofTab) return view;
  const def = '<staffDef n="90" lines="4" notationtype="tab.guitar"><label>Chords</label></staffDef>';
  const firstDefEnd = view.indexOf('</scoreDef>');
  const firstDef = view.slice(0, firstDefEnd);
  const beforeRef = spec.reference ? firstDef.indexOf('<staffDef n="' + spec.reference.staff + '"') : -1;
  const groupEnd = firstDef.lastIndexOf('</staffGrp>');
  const insertAt = beforeRef >= 0 ? beforeRef : groupEnd;
  view = insertAt >= 0
    ? view.slice(0, insertAt) + def + view.slice(insertAt)
    : firstDef + '<staffGrp>' + def + '</staffGrp>' + view.slice(firstDefEnd);
  const frets = [[4, 0], [3, 2], [2, 3], [1, 1]]
    .map(([course, fret]) => '<note tab.course="' + course + '" tab.fret="' + fret + '"/>').join('');
  return view.replace(/<measure\\b[^>]*>[\\s\\S]*?<\\/measure>/g, measure => {
    const group = '<tabGrp dur="4"><tabDurSym/>' + frets + '</tabGrp>';
    const staff = '<staff n="90"><layer n="1"><space dur="4"/>' + group + '<space dur="2"/></layer></staff>';
    const beforeReference = spec.reference ? measure.indexOf('<staff n="' + spec.reference.staff + '"') : -1;
    const end = beforeReference >= 0 ? beforeReference : measure.lastIndexOf('</measure>');
    return measure.slice(0, end) + staff + measure.slice(end);
  });
}
`;
    }
    if (id.endsWith('/lib/notation/musicxml-chunks.ts')) {
      return replace(source, 'return { from, to: coreTo + tail, firstSystem, endSystem, firstPage };',
        'console.info("T9 chunk " + JSON.stringify({ staves, budget, bars, from, to: coreTo + tail, firstSystem, endSystem }));\n  return { from, to: coreTo + tail, firstSystem, endSystem, firstPage };');
    }
  },
};
const server = await createServer({ plugins: [plugin], optimizeDeps: { entries: ['validation/harmony-reader.html'] }, server: { host: '0.0.0.0', port, strictPort: true } });
await server.listen();
let browser;
const counts = [];

function score(measures, withPlan) {
  const part = (id, name) => `<score-part id="${id}"><part-name>${name}</part-name></score-part>`;
  const music = (id, step) => `<part id="${id}">` + Array.from({ length: measures }, (_, bar) =>
    `<measure number="${bar + 1}">` + (bar === 0
      ? '<attributes><divisions>1</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>'
      : '') + (bar === 0 && id === 'P1' ? '<harmony><root><root-step>C</root-step></root><kind>major</kind></harmony>' : '')
      + `<note><pitch><step>${step}</step><octave>4</octave></pitch><duration>4</duration><type>whole</type></note></measure>`).join('') + '</part>';
  return '<score-partwise version="4.0"><work><work-title>T9 TAB proof' + (withPlan ? ' with TAB plan' : '') + '</work-title></work><part-list>'
    + part('P1', 'Guitar') + part('P2', 'Flute') + (withPlan ? part('P3', 'Violin') : '') + '</part-list>'
    + music('P1', 'E') + music('P2', 'C') + (withPlan ? music('P3', 'G') : '') + '</score-partwise>';
}

async function run({ both = false, reference = false, alone = false, endless = false, withPlan = false, width = 1280 }) {
  const page = await browser.newPage({ viewport: { width, height: 820 }, reducedMotion: 'reduce' });
  const vertical = [both ? 'both' : 'notation', reference ? 'with-reference' : 'no-reference'].join('-');
  const label = alone ? 'chords-alone' : endless ? 'endless' : vertical;
  const caseName = withPlan ? label + '-with-tab-plan' : label;
  const chunks = [], errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    const line = message.text();
    if (line.startsWith('T9 chunk ')) chunks.push(JSON.parse(line.slice('T9 chunk '.length)));
  });
  try {
    await page.addInitScript(budget => localStorage.setItem('scoreflow-chunking', JSON.stringify({ force: true, budget })), endless ? 480 : 12);
    await page.goto('http://127.0.0.1:' + port + '/validation/harmony-reader.html');
    await page.waitForFunction(() => window.reader);
    await page.evaluate(props => reader.render(props), {
      musicXml: score(endless ? 161 : 12, withPlan),
      view: endless ? 'endless' : 'vertical',
      settings: { barsPerLine: 1, zoom: width < 500 ? .35 : .6, tabView: both ? 'both' : 'notation', tabInstruments: { 'P1-1': 'guitar' } },
      partRoles: {
        arrangement: 'proof', edition: 'concert', revision: '1',
        accompaniment: { staffId: 'P1-1', generate: ['chords'], reference },
        bindings: { version: 1, parts: { P1: { role: 'melody', print: !alone }, P2: { role: 'melody', print: !alone } } },
      },
    });
    await page.waitForFunction(() => reader.chunkedImport && document.querySelector('g.staff[data-n="90"] g.tabGrp'), null, { timeout: 45000 });
    const screen = await page.locator('.score-system').first().evaluate(system => {
      const measure = system.querySelector('g.measure');
      const staff = measure.querySelector('g.staff[data-n="90"]');
      const text = [...staff.querySelectorAll('g.tabGrp g.note')].map(note => note.textContent.trim());
      return { staves: [...measure.querySelectorAll('g.staff')].map(el => Number(el.dataset.n)), frets: text,
        bars: system.querySelectorAll('g.measure').length };
    });
    const screenStaves = [1, ...(both ? [101] : []), 2, ...(withPlan ? [3] : []), 90, ...(reference ? [withPlan ? 4 : 3] : [])];
    assert.deepEqual(screen.staves, screenStaves, caseName + ' screen staff order');
    assert.deepEqual(screen.frets, ['0', '2', '3', '1'], caseName + ' screen fret group');
    const firstChunk = chunks.find(chunk => chunk.firstSystem === 0);
    assert.ok(firstChunk, caseName + ' forced chunk');
    console.log(JSON.stringify({ label: caseName, screen, firstChunk }));
    counts.push({ label: caseName, actual: firstChunk.staves, expected: screenStaves.length });
    if (endless) {
      counts.push({ label: caseName + ' system bars', actual: screen.bars, expected: 96 });
      return;
    }
    if (output && both) await page.screenshot({ path: join(output, caseName + '.png') });
    const pdfButton = page.getByRole('button', { name: 'Export PDF' });
    if (!await pdfButton.isVisible()) await page.getByRole('button', { name: 'More controls' }).click();
    await pdfButton.click();
    await page.getByText(/will have fewer than/).waitFor();
    const beforeSave = await page.evaluate(() => reader.pages.length);
    const [download] = await Promise.all([page.waitForEvent('download'), page.locator('.pdf-save').click()]);
    const path = await download.path();
    const pdfText = execFileSync('pdftotext', ['-layout', path, '-'], { encoding: 'utf8', stdio: 'pipe' });
    const pdf = await page.evaluate(beforeSave => reader.pages[beforeSave], beforeSave);
    const printStaves = alone ? [90] : screenStaves;
    assert.deepEqual(pdf.proofStaves, printStaves, caseName + ' PDF staff order');
    assert.ok(pdf.proofFrets.length, caseName + ' PDF fret group is present');
    assert.ok(pdf.proofFrets.every(frets => frets.join() === '0,2,3,1'), caseName + ' PDF fret group');
    assert.match(pdf.text, /Chords/, caseName + ' PDF Chords label');
    for (const digit of ['0', '2', '3', '1']) assert.match(pdfText, new RegExp('(?:^|\\s)' + digit + '(?=\\s|$)'), caseName + ' downloaded PDF fret ' + digit);
    assert.deepEqual([...errors, ...await page.evaluate(() => reader.state.errors)], []);
    if (output && (alone || (both && reference))) {
      await download.saveAs(join(output, caseName + '.pdf'));
      execFileSync('pdftoppm', ['-png', '-f', '1', '-l', '1', '-singlefile', path, join(output, caseName + '-print')], { stdio: 'pipe' });
    }
    console.log(caseName + ' downloaded PDF staves ' + printStaves.join(', ') + ' with frets 0, 2, 3, 1');
  } catch (error) {
    console.error(caseName, errors, await page.evaluate(() => ({
      state: window.reader?.state, mix: JSON.stringify(window.reader?.mix),
      staves: [...document.querySelectorAll('.score-system:first-child g.staff')].map(staff => staff.dataset.n),
      pdf: document.querySelector('.pdf-panel')?.textContent,
    })));
    throw error;
  } finally {
    await page.close();
  }
}

try {
  browser = await chromium.launch({ args: ['--no-sandbox'] });
  for (const both of [false, true]) {
    for (const reference of [false, true]) await run({ both, reference, width: reference ? 1280 : 390 });
  }
  await run({ alone: true });
  await run({ both: true, reference: true, endless: true });
  await run({ reference: true, endless: true, withPlan: true });
  assert.deepEqual(counts.map(({ label, actual }) => [label, actual]),
    counts.map(({ label, expected }) => [label, expected]), 'Screen and forced chunk budgets count the Chords TAB once');
} finally {
  await browser?.close();
  await server.close();
}
