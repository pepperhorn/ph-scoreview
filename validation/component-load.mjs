// npm run build && node validation/component-load.mjs > baseline.json
import { build, version as vite } from 'vite';
import { chromium } from 'playwright-core';
import { version as react } from 'react';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { cpus, loadavg, release } from 'node:os';
import { extname } from 'node:path';
import { instrument, replay, resources } from './component-load-trace.mjs';
import { songs } from './component-load-fixtures.mjs';

const mode = process.argv[2] || 'baseline';
if (!['baseline', 'smoke', 'stale', 'seek', 'trace', 'lifecycle'].includes(mode)) throw new Error('unknown mode');
const url = 'http://127.0.0.1:5561/component-load.html';
const timeout = 15000;
const paths = ['cold', 'keyed', 'same'];
const viewports = { desktop: { width: 1280, height: 820 }, phone: { width: 390, height: 844 } };
const sha = data => createHash('sha256').update(data).digest('hex');
const head = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
const bundle = await build({
  root: 'validation', configFile: false, publicDir: false, envFile: false, logLevel: 'error',
  build: { write: false, assetsInlineLimit: 0, rolldownOptions: { input: 'validation/component-load.html' } },
});
const files = new Map(bundle.output.map(item => ['/' + item.fileName, Buffer.from(item.code ?? item.source)]));
files.set('/local/fonts/Bravura.woff2', await readFile('packages/pepperscore-sounds-complete/fonts/Bravura.woff2'));
const verovio = [...files.keys()].filter(path => path.includes('/verovio-') && path.endsWith('.mjs'));
const modules = ['verovio-module', 'verovio'].map(name => {
  const path = verovio.find(key => name === 'verovio-module' ? key.includes('-module-') : !key.includes('-module-'));
  files.set('/custom/' + name + '.mjs', files.get(path));
  return new URL(path, url).href;
});
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.woff2': 'font/woff2' };
const requests = [];
const server = createServer((request, response) => {
  requests.push(request.url);
  const bytes = files.get(request.url);
  if (!bytes) return response.writeHead(404).end();
  response.writeHead(200, { 'Content-Type': types[extname(request.url)], 'Cache-Control': 'public, max-age=3600' }).end(bytes);
});
await new Promise(resolve => server.listen(5561, '127.0.0.1', resolve));
const report = {
  mode, vite, react, head, started: new Date(), node: process.version, kernel: release(),
  cpu: cpus()[0].model, cores: cpus().length, load: loadavg(), viewports, timeout,
  fixtures: songs.map(({ title, xml }) => [title, sha(xml)]),
  loads: [], trials: [], failures: [], traces: [],
};

async function run(device, path, order, control) {
  const browser = await chromium.launch();
  report.chromium = browser.version();
  const page = await browser.newPage({ viewport: viewports[device] });
  const errors = [];
  const trace = { path, phases: [] };
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => { if (!response.ok()) errors.push(response.url()); });
  requests.length = 0;
  let phase = 'host';
  try {
    if (mode === 'trace') await page.addInitScript(instrument);
    await page.goto(url);
    if (requests.some(name => /worker|verovio|woff|\.css/.test(name))) throw new Error('early reader asset');
    const sequence = path === 'cold' ? order : [4, ...order];
    for (const index of sequence) {
      const next = songs[index];
      phase = next.title;
      const point = await page.evaluate(args => window.begin(args), {
        next, keyed: path === 'keyed', control: index === 4 ? undefined : control,
        timeout: control === 'stale' && index !== 4 ? 2000 : timeout,
      });
      await page.mouse.click(point.x, point.y);
      const marks = await page.evaluate(ms => window.finish(ms), timeout);
      if (errors.length) throw new Error(errors.join(', '));
      if (mode === 'trace') {
        const state = await page.evaluate(() => window.inspectTrial());
        const renderer = page.workers().find(worker => worker.url().includes('verovio.worker'));
        trace.phases.push({ ...state, resources: await renderer.evaluate(resources) });
      }
      if (index !== 4) report.trials.push({ device, path, song: phase, ...marks });
    }
    phase = 'dispose';
    await page.evaluate(() => window.dispose());
    if (mode === 'trace') {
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
    await browser.close();
  }
}

function summary(trials, key = 'end') {
  const times = trials.map(t => t[key]).sort((a, b) => a - b);
  const n = times.length;
  if (!n) return;
  return { n, median: (times[Math.floor((n - 1) / 2)] + times[Math.floor(n / 2)]) / 2, p95: times[Math.ceil(n * 0.95) - 1] };
}
try {
  if (mode === 'lifecycle') {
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
  } else if (mode === 'stale' || mode === 'seek') {
    await run('desktop', 'same', [0], mode);
  } else {
    for (const device of Object.keys(viewports)) {
      const rounds = device === 'desktop' && mode === 'baseline' ? 5 : 1;
      for (let round = 0; round < rounds; round++) {
        const order = [0, 1, 2, 3].map(i => (round + i) % 4);
        for (const path of paths) {
          if (path === 'cold') for (const index of order) await run(device, path, [index]);
          else await run(device, path, order);
          const load = loadavg()[0];
          report.loads.push([device, round, path, load]);
          console.error(device, round, path, report.trials.length, load);
        }
      }
    }
  }
} finally {
  server.close();
  report.endLoad = loadavg();
  report.summary = {};
  for (const device of Object.keys(viewports)) for (const path of paths) {
    const rows = report.trials.filter(t => t.device === device && t.path === path);
    if (!rows.length) continue;
    const bySong = Object.fromEntries(songs.slice(0, 4).map(({ title }) =>
      [title, summary(rows.filter(t => t.song === title))]));
    report.summary[device + '-' + path] = { ...summary(rows), component: summary(rows, 'component'), bySong };
  }
  if (report.trials.length) console.error(report.summary);
  console.log(JSON.stringify(report));
}
