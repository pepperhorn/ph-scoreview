// Invoked in each archived arm by component-reuse.mjs.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve } from 'node:path';
import { availableParallelism, cpus, release } from 'node:os';
import { build, version as vite } from 'vite';
import { chromium } from 'playwright-core';
import { version as react } from 'react';
import { digest, sha, songOrder, sourceHashes } from './component-load-calibration.mjs';
import { songs } from './component-load-fixtures.mjs';
import { observe, workerHeap } from './component-reuse-observe.mjs';

const [mode, device = 'desktop', path, index] = process.argv.slice(2);
const timeout = 15000;
const viewports = { desktop: { width: 1280, height: 820 }, phone: { width: 390, height: 844 } };
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.woff2': 'font/woff2' };
const bundle = await build({
  root: 'validation', configFile: false, publicDir: false, envFile: false, logLevel: 'error',
  plugins: [{
    name: 'capture-reader-for-interruption', enforce: 'pre',
    resolveId(source, importer) {
      if (source === 'react-dom/client' && importer?.endsWith('/component-load-host.js')) {
        return resolve('validation/component-reuse-root.js');
      }
    },
  }],
  build: { write: false, assetsInlineLimit: 0, rolldownOptions: { input: 'validation/component-load.html' } },
});
const files = new Map(bundle.output.map(item => ['/' + item.fileName, Buffer.from(item.code ?? item.source)]));
files.set('/local/fonts/Bravura.woff2', await readFile('packages/pepperscore-sounds-complete/fonts/Bravura.woff2'));
const hostAssets = ['/component-load.html', ...bundle.output.filter(item => item.type === 'chunk' &&
  (item.isEntry || item.fileName.startsWith('assets/rolldown-runtime-'))).map(item => '/' + item.fileName)];
const outputs = Object.fromEntries([...files].map(([name, bytes]) => [name, sha(bytes)]).sort());
const delivered = {};
const server = createServer((req, res) => {
  if (!files.has(req.url)) return res.writeHead(404).end();
  delivered[req.url] = outputs[req.url];
  res.writeHead(200, { 'Content-Type': types[extname(req.url)], 'Cache-Control': 'public, max-age=3600' }).end(files.get(req.url));
});

// 512 measures keep the whole-document import and layout paths busy without chunking.
const primer = songs[4];
const bar = primer.xml.match(/<measure number="2">.*?<\/measure>/s)[0];
const large = primer.xml.replace(primer.title, 'Interrupted').replace('</part>', Array.from({ length: 507 },
  (_, i) => bar.replace('number="2"', 'number="' + (6 + i) + '"')).join('') + '</part>');
const browser = await chromium.launch();
const report = {
  mode, started: new Date(), device, path, round: Number(index), outputs, delivered,
  environment: { node: process.version, vite, react, chromium: browser.version(), cpu: cpus()[0].model,
    cores: cpus().length, kernel: release(), available: availableParallelism(), profile: 'ephemeral',
    transport: 'loopback HTTP uncompressed max-age=3600', viewports, timeout },
  fixtures: [...songs.map(song => [song.title, sha(song.xml)]), ['Interrupted', sha(large)]],
  hashes: { ...await sourceHashes(true), bundle: digest(Object.entries(outputs)) },
  trials: [], failures: [], teardowns: [],
};
const args = next => ({ next, hostAssets, timeout, keyed: true });

async function visit(page, next, busy) {
  const point = busy ? await page.evaluate(input => window.replaceBusy(input), { args: args(next), xml: large, kind: busy })
    : await page.evaluate(input => window.begin(input), args(next));
  await page.mouse.click(point.x, point.y);
  const marks = await page.evaluate(ms => window.finish(ms), timeout);
  const ink = await page.evaluate(png => window.checkPixels(png), (await page.screenshot()).toString('base64'));
  const state = await page.evaluate(() => window.reuseState());
  const row = { device, path: busy, song: next.title, ...marks, ink, state };
  assert.equal(state.channels, 1);
  assert.equal(state.subscriptions, 1);
  assert.equal(state.audio, 0);
  if (busy) {
    report.trials.push(row);
    assert.equal(state.interrupted.kind, busy);
    assert.equal(state.interrupted.immediate, true, 'old renderer did not terminate synchronously while busy');
    assert.equal(state.generation, state.interrupted.generation + 1);
  }
  return row;
}

async function withReader(run, strict = false) {
  const page = await browser.newPage({ viewport: viewports[device] });
  page.on('pageerror', error => report.failures.push(error.message));
  page.on('response', res => { if (!res.ok()) report.failures.push(res.url()); });
  try {
    await page.addInitScript(observe);
    await page.goto('http://127.0.0.1:5562/component-load.html');
    await page.evaluate(value => { window.strictReader = value; }, strict);
    await run(page);
    await page.evaluate(() => window.dispose());
    const after = await page.evaluate(() => window.reuseState());
    report.teardowns.push(after);
    assert.deepEqual([after.active, after.channels, after.subscriptions, after.audio], [0, 0, 0, 0]);
    // terminate() is synchronous to the caller. Chromium can report target
    // closure later, especially while the old worker is inside WASM layout.
    const closing = page.workers();
    after.closing = closing.map(worker => worker.url());
    if (closing.length) {
      let timer;
      try {
        await Promise.race([
          Promise.all(closing.map(worker => new Promise(resolve => worker.once('close', resolve)))),
          new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('worker did not close')), timeout); }),
        ]);
      } finally {
        clearTimeout(timer);
      }
    }
    after.browserWorkers = page.workers().length;
    assert.equal(after.browserWorkers, 0, 'live browser worker after disposal');
  } finally {
    await page.close();
  }
}

// V8 includes compiled code in usedSize. Separate that from the reader's
// objects and strings at the same end-of-generation document each time.
async function pageSnapshot(cdp) {
  const chunks = [];
  const append = ({ chunk }) => chunks.push(chunk);
  cdp.on('HeapProfiler.addHeapSnapshotChunk', append);
  try {
    await cdp.send('HeapProfiler.takeHeapSnapshot');
  } finally {
    cdp.off('HeapProfiler.addHeapSnapshotChunk', append);
  }
  const { snapshot: { meta }, nodes } = JSON.parse(chunks.join(''));
  const type = meta.node_fields.indexOf('type');
  const size = meta.node_fields.indexOf('self_size');
  const totals = {};
  for (let i = 0; i < nodes.length; i += meta.node_fields.length) {
    const name = meta.node_types[type][nodes[i + type]];
    const row = totals[name] ??= { count: 0, bytes: 0 };
    row.count++;
    row.bytes += nodes[i + size];
  }
  return totals;
}

async function memory(page) {
  const cdp = await page.context().newCDPSession(page);
  const session = await browser.newBrowserCDPSession();
  const samples = report.samples = [];
  const documents = report.documents = [];
  // Repeat the same shape at each position with distinct XML.
  const cycles = 6;
  for (let n = 0; n < cycles * 33; n++) {
    const position = n % 33;
    const song = songs[position % 4];
    const title = song.title + '-' + String(n).padStart(3, '0');
    const next = { ...song, title, xml: song.xml.replace(song.title, title) };
    await visit(page, next);
    const settled = await page.waitForFunction(() => window.reuseState().pending === 0, null, { timeout });
    await settled.dispose();
    const state = await page.evaluate(() => window.reuseState());
    documents.push({ title, hash: sha(next.xml), ...state });
    assert.equal(state.generation, 1 + Math.floor(n / 33));
    assert.equal(state.imports, position + 1);
    assert.equal(state.baselines, Math.min(position + 1, 2));
    assert.ok(state.wasm > 0 && state.peak < 384 * 2 ** 20);
    if (![1, 16, 32].includes(position)) continue;
    await cdp.send('HeapProfiler.collectGarbage');
    const { usedSize } = await cdp.send('Runtime.getHeapUsage');
    const sample = { position, ...state, page: usedSize, ...await workerHeap(session) };
    sample.dom = await cdp.send('Memory.getDOMCounters');
    if (position === 32) sample.snapshot = await pageSnapshot(cdp);
    assert.ok(sample.page > 0 && sample.worker > 0);
    samples.push(sample);
  }
  assert.equal(new Set(documents.map(d => d.hash)).size, cycles * 33);
  assert.equal(new Set(samples.map(s => s.targetId)).size, cycles);
  for (let generation = 1; generation <= cycles; generation++) {
    assert.equal(new Set(samples.filter(s => s.generation === generation).map(s => s.targetId)).size, 1);
  }
  report.retention = [1, 16, 32].map(position => {
    const rows = samples.filter(s => s.position === position);
    const series = key => rows.map(row => row[key]);
    return { position, page: series('page'), worker: series('worker'), wasm: series('wasm'), baselines: series('baselines') };
  });
}

try {
  await new Promise(resolve => server.listen(5562, '127.0.0.1', resolve));
  if (mode === 'proof') {
    for (const strict of [false, true]) {
      await withReader(async page => {
        const from = await visit(page, primer);
        const to = await visit(page, songs[0]);
        (report.idle ??= []).push({ strict, before: from.state, after: to.state });
      }, strict);
    }
    for (const kind of ['import', 'render']) {
      await withReader(async page => {
        await visit(page, primer);
        await visit(page, songs[0], kind);
      });
    }
    for (const row of report.idle) {
      assert.ok(row.after.generation === row.before.generation, 'idle replacement started another worker');
    }
  } else if (mode === 'memory') await withReader(memory);
  else if (mode === 'round') {
    assert.ok(['import', 'render'].includes(path));
    await withReader(async page => {
      await visit(page, primer);
      for (const i of songOrder(report.round)) await visit(page, songs[i], path);
    });
  } else assert.equal(mode, 'manifest');
} catch (error) {
  report.failures.push(error.message);
  console.error(error);
} finally {
  await browser.close();
  server.close();
  report.hashes.delivered = digest(Object.entries(delivered));
  if (report.failures.length) process.exitCode = 1;
  console.log(JSON.stringify(report));
}
