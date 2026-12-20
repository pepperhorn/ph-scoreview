// npm run build && node validation/component-load.mjs > baseline.json
import { build, version as vite } from 'vite';
import { chromium } from 'playwright-core';
import { version as react } from 'react';
import { createServer } from 'node:http';
import { calibrate, digest, legacySchedule, paths, rounds, sha, songOrder, sourceHashes, summary } from './component-load-calibration.mjs';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { availableParallelism, cpus, loadavg, release } from 'node:os';
import { extname } from 'node:path';
import { instrument, replay, resources } from './component-load-trace.mjs';
import { songs } from './component-load-fixtures.mjs';

const mode = process.argv[2] || 'baseline';
if (!['baseline', 'smoke', 'stale', 'seek', 'trace', 'lifecycle', 'profiles', 'aa', 'faint', 'covered', 'fade', 'round', 'manifest', 'preload'].includes(mode)) throw new Error('unknown mode');
const url = 'http://127.0.0.1:5565/component-load.html';
const timeout = 15000;
const viewports = { desktop: { width: 1280, height: 820 }, phone: { width: 390, height: 844 } };
const controls = {
  faint: '.score-stage { opacity: .03 !important }',
  covered: '.reader-area::after { content: ""; position: fixed; inset: 0; background: white; z-index: 999999; pointer-events: none }',
};
const available = availableParallelism();
const relativeLoad = () => loadavg()[0] / available;
const dirty = () => execFileSync('git', ['status', '--porcelain'], { encoding: 'utf8' }).trimEnd();
const paired = mode === 'round' || mode === 'manifest';
const archived = paired && !existsSync('.git');
const initialDirty = archived ? null : dirty();
const hashes = await sourceHashes(paired);
if (mode === 'aa') {
  execFileSync('npm', ['run', 'build', '-w', 'pepperscore'], { stdio: ['ignore', 2, 2] });
  if ((await sourceHashes()).dist !== hashes.dist) throw new Error('stale dist differs from fresh build, rerun on fresh output');
}
const head = archived ? null : execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
const bundle = await build({
  root: 'validation', configFile: false, publicDir: false, envFile: false, logLevel: 'error',
  build: { write: false, assetsInlineLimit: 0, rolldownOptions: { input: 'validation/component-load.html' } },
});
const files = new Map(bundle.output.map(item => ['/' + item.fileName, Buffer.from(item.code ?? item.source)]));
files.set('/local/fonts/Bravura.woff2', await readFile('packages/pepperscore-sounds-complete/fonts/Bravura.woff2'));
const assets = new Map([...files].map(([path, bytes]) => [path, sha(bytes)]));
hashes.bundle = digest(assets);
const outputs = mode === 'manifest' ? Object.fromEntries([...assets].sort()) : undefined;
const hostAssets = new Set(['/component-load.html']);
for (const chunk of bundle.output) {
  if (chunk.type !== 'chunk' || !(chunk.isEntry || chunk.fileName.startsWith('assets/rolldown-runtime-'))) continue;
  if (chunk.moduleIds.some(id => id.includes('/pepperscore/dist/'))) throw new Error('reader in host entry');
  hostAssets.add('/' + chunk.fileName);
}
const verovio = [...files.keys()].filter(path => path.includes('/verovio-') && path.endsWith('.mjs'));
const modules = ['verovio-module', 'verovio'].map(name => {
  const path = verovio.find(key => name === 'verovio-module' ? key.includes('-module-') : !key.includes('-module-'));
  const custom = '/custom/' + name + '.mjs';
  files.set(custom, files.get(path));
  assets.set(custom, assets.get(path));
  return new URL(path, url).href;
});
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.woff2': 'font/woff2' };
const requests = [];
const served = new Map();
const delivered = new Map();
const diagnostics = mode === 'trace' || mode === 'profiles';
const server = createServer((request, response) => {
  requests.push(request.url);
  const bytes = files.get(request.url);
  if (!bytes) return response.writeHead(404).end();
  delivered.set(request.url, assets.get(request.url));
  if (/\.m?js$/.test(request.url)) served.set(request.url, assets.get(request.url));
  response.writeHead(200, { 'Content-Type': types[extname(request.url)], 'Cache-Control': 'public, max-age=3600' }).end(bytes);
});
await new Promise(resolve => server.listen(5565, '127.0.0.1', resolve));
const report = {
  mode, outputs, vite, react, head, dirty: initialDirty, rebuilt: mode === 'aa', hashes, available,
  profile: mode === 'profiles' ? 'see individual traces' : 'ephemeral', transport: 'loopback HTTP uncompressed max-age=3600', hostAssets: [...hostAssets],
  started: new Date(), node: process.version, kernel: release(),
  cpu: cpus()[0].model, cores: cpus().length, load: loadavg(), viewports, timeout,
  fixtures: songs.map(({ title, xml }) => [title, sha(xml)]),
  loads: [], trials: [], failures: [], traces: [],
};

async function run(device, path, order, control, persistent = false) {
  const viewport = viewports[device];
  const session = persistent ? await chromium.launchPersistentContext('', { viewport }) : await chromium.launch();
  const page = persistent ? session.pages()[0] : await session.newPage({ viewport });
  if (!persistent) report.chromium = session.version();
  const errors = [];
  const trace = { path, profile: persistent ? 'temporary on-disk' : 'ephemeral', phases: [] };
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => { if (!response.ok()) errors.push(response.url()); });
  requests.length = 0;
  let phase = 'host';
  try {
    if (diagnostics) await page.addInitScript(instrument);
    await page.goto(url);
    if (control === 'preload') await page.evaluate(() => window.preloadReader());
    const early = requests.filter(name => !hostAssets.has(name));
    if (early.length) throw new Error('unexpected pre-clock asset: ' + early.join(', '));
    if (controls[control]) await page.addStyleTag({ content: controls[control] });
    const sequence = path === 'cold' ? order : [4, ...order];
    for (const index of sequence) {
      const next = songs[index];
      phase = next.title;
      const point = await page.evaluate(args => window.begin(args), {
        next, hostAssets: report.hostAssets, keyed: path === 'keyed', control: index === 4 ? undefined : control,
        timeout: control === 'stale' && index !== 4 ? 2000 : timeout,
      });
      await page.mouse.click(point.x, point.y);
      const marks = await page.evaluate(ms => window.finish(ms), timeout);
      const screenshot = await page.screenshot();
      const ink = await page.evaluate(png => window.checkPixels(png), screenshot.toString('base64'));
      if (errors.length) throw new Error(errors.join(', '));
      if (diagnostics) {
        const state = await page.evaluate(() => window.inspectTrial());
        const renderer = page.workers().find(worker => worker.url().includes('verovio.worker'));
        trace.phases.push({ ...state, resources: await renderer.evaluate(resources) });
      }
      if (index !== 4) report.trials.push({ device, path, song: phase, ...marks, ink });
    }
    phase = 'dispose';
    await page.evaluate(() => window.dispose());
    if (diagnostics) {
      const after = await page.evaluate(() => window.trace());
      report.traces.push({ ...trace, ...after, page: await page.evaluate(resources), requests: [...requests] });
      if (after.active || after.audio || after.channels) throw new Error('worker, audio or channel leak');
    }
    if (requests.some(name => /pack\.json|soundfonts|instruments/.test(name))) throw new Error('sound requested');
  } catch (error) {
    const state = await page.evaluate(() => window.inspectTrial?.()).catch(() => null);
    report.failures.push({ device, path, phase, error: error.message, state, errors, requests: [...requests] });
    console.error(report.failures.at(-1));
    process.exitCode = 1;
  } finally {
    await session.close();
  }
}

async function runPath(device, path, order) {
  if (path === 'cold') {
    for (const index of order) await run(device, path, [index]);
  } else await run(device, path, order);
}

async function matchedRounds() {
  report.arms = [];
  for (let round = 0; round < rounds; round++) {
    const order = songOrder(round);
    for (const path of paths) {
      for (const label of round % 2 ? 'BA' : 'AB') {
        const before = relativeLoad();
        served.clear();
        await runPath('desktop', path, order);
        const js = digest(served);
        hashes.servedJS ??= js;
        report.arms.push({ round, label, path, before, after: relativeLoad(), js, trials: report.trials.splice(0) });
        console.error(round, label, path, report.arms.at(-1).after);
      }
    }
  }
  report.dirty ||= dirty();
  report.calibration = calibrate(report, songs.slice(0, 4).map(song => song.title));
  console.error(report.calibration);
  if (report.calibration.status === 'invalid') process.exitCode ||= 2;
}

try {
  if (mode === 'aa') {
    await matchedRounds();
  } else if (mode === 'manifest') {
    const browser = await chromium.launch();
    report.chromium = browser.version();
    await browser.close();
  } else if (mode === 'round') {
    const [, , , device, index, path] = process.argv;
    if (!Object.hasOwn(viewports, device) || !/^\d+$/.test(index) || !Number.isSafeInteger(Number(index)) ||
        (path && !paths.includes(path))) throw new Error('round desktop|phone INDEX [cold|keyed|same]');
    report.round = Number(index);
    for (const selected of path ? [path] : paths) await runPath(device, selected, songOrder(report.round));
  } else if (mode === 'profiles') {
    for (const persistent of [false, true]) await run('desktop', 'keyed', [0, 1], undefined, persistent);
  } else if (mode === 'lifecycle') {
    const browser = await chromium.launch();
    try {
      const page = await browser.newPage({ viewport: viewports.desktop });
      const cdp = await page.context().newCDPSession(page);
      await page.exposeFunction('sampleHeap', async () => {
        await cdp.send('HeapProfiler.collectGarbage');
        const { usedSize } = await cdp.send('Runtime.getHeapUsage');
        const wasmPeak = await page.evaluate(() => window.__scoreflowVerovioHeapPeak);
        return { usedSize, wasmPeak };
      });
      await page.addInitScript(instrument);
      await page.goto(url);
      report.lifecycle = await page.evaluate(({ songs, timeout }) => window.lifecycle(songs, timeout), { songs, timeout });
      report.lifecycle.assets = requests.filter(name => name.endsWith('.mjs'));
      if (new Set(report.lifecycle.assets).size !== 2 || report.lifecycle.assets.some(name => !name.startsWith('/custom/'))) {
        throw new Error('unexpected custom module requests');
      }
      console.error(report.lifecycle);
    } finally {
      await browser.close();
    }
  } else if (mode === 'trace') {
    for (const path of paths) await run('desktop', path, [0]);
    const browser = await chromium.launch();
    try {
      const page = await browser.newPage();
      await page.goto(url);
      report.replay = await page.evaluate(replay, { urls: modules, resourceSource: resources.toString() });
    } finally {
      await browser.close();
    }
  } else if (mode in controls || mode === 'fade' || mode === 'preload') {
    await run('desktop', 'cold', [0], mode);
  } else if (mode === 'stale' || mode === 'seek') {
    await run('desktop', 'same', [0], mode);
  } else {
    for (const { device, round, path, order } of legacySchedule(mode)) {
      await runPath(device, path, order);
      const load = loadavg()[0];
      report.loads.push([device, round, path, load]);
      console.error(device, round, path, report.trials.length, load);
    }
  }
} finally {
  server.close();
  report.endLoad = loadavg();
  hashes.servedJS ??= digest(served);
  report.served = Object.fromEntries(served);
  report.delivered = Object.fromEntries([...delivered].sort());
  hashes.delivered = digest(delivered);
  if (mode === 'baseline' || mode === 'smoke') report.counts = {
    planned: mode === 'baseline' ? 72 : 24, completed: report.trials.length, failed: report.failures.length,
  };
  if (mode === 'aa') report.counts = {
    planned: rounds * paths.length * 2 * 4, completed: report.arms.reduce((sum, arm) => sum + arm.trials.length, 0),
    failed: report.failures.length,
  };
  report.summary = {};
  for (const device of Object.keys(viewports)) for (const path of paths) {
    if (diagnostics) continue;
    const rows = report.trials.filter(t => t.device === device && t.path === path);
    if (!rows.length) continue;
    const bySong = Object.fromEntries(songs.slice(0, 4).map(({ title }) =>
      [title, summary(rows.filter(t => t.song === title))]));
    report.summary[device + '-' + path] = { ...summary(rows), component: summary(rows, 'component'), bySong };
  }
  if (report.trials.length && mode !== 'round') console.error(report.summary);
  console.log(JSON.stringify(report));
}
