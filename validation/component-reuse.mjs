// node validation/component-reuse.mjs proof BASE CANDIDATE
// node validation/component-reuse.mjs busy BASE CANDIDATE aa.json screen.json
// Run busy only in the reserved timing window after the pinned T5 screen.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { digest, sha, summary } from './component-load-calibration.mjs';
import { analyse, bootstrap, devices, draws, seed } from './component-pair-stats.mjs';
import { changedInputs, checkAssets, collectPair, verifiedPairs } from './component-pair-window.mjs';

const [mode, base, candidate, aaFile, screenFile] = process.argv.slice(2);
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trimEnd();
const work = mkdtempSync(join(tmpdir(), 'component-reuse-'));
const inputs = ['package.json', 'package-lock.json', 'vite.config.mjs', 'packages/pepperscore',
  'packages/*/package.json', 'apps/*/package.json', 'packages/pepperscore-sounds-complete/fonts/Bravura.woff2'];
const pinned = ['validation/component-load*.js', 'validation/component-load*.mjs', 'validation/component-load.html',
  'validation/component-pair*.mjs'];
const extras = ['validation/component-reuse*.js', 'validation/component-reuse*.mjs'];
const report = {
  mode, started: new Date(), command: 'node validation/component-reuse.mjs ' + process.argv.slice(2).join(' '),
  npm: execFileSync('npm', ['-v'], { encoding: 'utf8' }).trim(), harness: { revision: git('rev-parse', 'HEAD') },
  builds: {}, pairs: [], failures: [],
};

function extract(cwd, revision, paths) {
  const bytes = execFileSync('git', ['archive', revision, ...paths], { maxBuffer: 64 * 1024 ** 2 });
  const names = execFileSync('tar', ['-xvf', '-'], { cwd, input: bytes, encoding: 'utf8' }).trim().split('\n');
  const entries = names.filter(name => !name.endsWith('/')).sort().map(name => [name, sha(readFileSync(join(cwd, name)))]);
  return { archive: sha(bytes), files: Object.fromEntries(entries), digest: digest(entries) };
}

function calibration() {
  const bytes = readFileSync(aaFile);
  const aa = JSON.parse(bytes);
  assert.equal(aa.mode, 'aa');
  assert.equal(aa.builds.A.revision, base);
  assert.equal(aa.analysis.status, 'calibrated');
  assert.equal(analyse(verifiedPairs(aa), 'aa', 10).status, 'calibrated');
  const raw = readFileSync(screenFile);
  const screen = JSON.parse(raw);
  assert.equal(screen.mode, 'screen');
  assert.equal(screen.target, 'keyed');
  assert.equal(screen.calibration.sha256, sha(bytes));
  assert.deepEqual(screen.environment, aa.environment);
  assert.deepEqual(screen.fixtures, aa.fixtures);
  assert.deepEqual(screen.harness.files, aa.harness.files);
  assert.deepEqual(screen.builds.A, aa.builds.A);
  assert.equal(screen.builds.B.revision, candidate);
  assert.equal(screen.npm, report.npm);
  assert.equal(aa.npm, report.npm);
  assert.deepEqual(analyse(verifiedPairs(screen), 'screen', screen.analysis.count, 'keyed'), screen.analysis);
  report.calibration = { sha256: sha(bytes), screen: sha(raw), status: screen.analysis.status };
  return screen;
}

function browser(label, ...args) {
  const command = ['validation/component-reuse-browser.mjs', ...args];
  const child = spawnSync(process.execPath, command, { cwd: join(work, label), encoding: 'utf8', maxBuffer: 8 * 1024 ** 2 });
  if (!child.stdout) throw new Error(child.error?.message || child.stderr || 'missing browser report');
  const data = JSON.parse(child.stdout);
  data.command = 'node ' + command.join(' ');
  data.exit = child.status;
  if (child.stderr) data.log = child.stderr;
  const build = report.builds[label];
  try {
    report.environment ??= data.environment;
    report.fixtures ??= data.fixtures;
    assert.deepEqual(data.environment, report.environment);
    assert.deepEqual(data.fixtures, report.fixtures);
    assert.equal(data.hashes.harness, report.harness.digest);
    checkAssets(data.outputs, data.hashes.bundle);
    if (data.mode !== 'manifest') {
      assert.deepEqual(data.outputs, build.outputs);
      assert.equal(data.hashes.dist, build.hashes.dist);
      checkAssets(data.delivered, data.hashes.delivered);
      for (const [name, hash] of Object.entries(data.delivered)) assert.equal(hash, data.outputs[name], name);
    }
    if (data.mode === 'round') {
      assert.equal(child.status, 0);
      assert.deepEqual([data.device, data.path, String(data.round)], args.slice(1));
      build.hashes.delivered ??= data.hashes.delivered;
      build.delivered ??= data.delivered;
      assert.deepEqual(data.hashes, build.hashes);
    }
  } catch (error) { data.failures.push(error.message); }
  return data;
}

function prepare() {
  assert.ok(['proof', 'busy'].includes(mode));
  assert.equal(base, '30d8008c9149fa49d85b59e982689cb202d6e27e');
  assert.equal(candidate, report.harness.revision);
  assert.equal(git('status', '--porcelain'), '');
  git('diff', '--exit-code', base, candidate, '--', ...pinned);
  const screen = mode === 'busy' ? calibration() : undefined;
  for (const [label, revision] of Object.entries({ A: base, B: candidate })) {
    const cwd = join(work, label);
    mkdirSync(cwd);
    const source = extract(cwd, revision, inputs);
    const harness = extract(cwd, base, pinned);
    harness.digest = digest(Object.entries(harness.files).map(([path, hash]) => [path.slice('validation/'.length), hash]));
    const observer = extract(cwd, candidate, extras);
    if (label === 'A') {
      Object.assign(report.harness, harness);
      report.observer = observer;
    } else {
      assert.deepEqual(harness.files, report.harness.files);
      assert.deepEqual(observer, report.observer);
      report.changed = changedInputs(report.builds.A.source.files, source.files);
    }
    if (screen) {
      assert.deepEqual(screen.harness.files, harness.files);
      assert.deepEqual(screen.builds[label].source.files, source.files);
    }
    const commands = [['ci'], ['run', 'build', '-w', 'pepperscore']];
    const build = report.builds[label] = { revision, source, commands: commands.map(args => 'npm ' + args.join(' ')) };
    for (const args of commands) execFileSync('npm', args, { cwd, stdio: ['ignore', 2, 2] });
    const data = browser(label, 'manifest');
    assert.equal(data.exit, 0, data.log);
    assert.deepEqual(data.failures, []);
    build.commands.push(data.command);
    build.outputs = data.outputs;
    const { harness: code, dist, bundle } = data.hashes;
    build.hashes = { harness: code, dist, bundle };
    if (screen) {
      assert.equal(dist, screen.builds[label].hashes.dist);
      assert.deepEqual(screen.fixtures, data.fixtures.slice(0, -1));
      assert.deepEqual(screen.environment, data.environment);
    }
  }
}

function proof() {
  report.control = browser('A', 'proof');
  report.candidate = browser('B', 'proof');
  assert.equal(report.control.exit, 1);
  assert.deepEqual(report.control.failures, ['idle replacement started another worker']);
  for (const data of [report.control, report.candidate]) {
    assert.deepEqual(data.trials.map(row => row.path), ['import', 'render']);
    assert.deepEqual(data.idle.map(row => row.strict), [false, true]);
    for (const row of data.idle) {
      assert.equal(row.after.generation - row.before.generation, data === report.control ? 1 : 0);
    }
  }
  assert.equal(report.candidate.exit, 0, report.candidate.log);
  assert.deepEqual(report.candidate.failures, []);
  report.memory = browser('B', 'memory');
  assert.equal(report.memory.exit, 0, report.memory.log);
  assert.deepEqual(report.memory.failures, []);
  report.analysis = { status: 'review post-GC retention series before accepting' };
}

async function busy() {
  for (const count of [5, 10]) {
    for (let round = count - 5; round < count; round++) {
      for (const device of devices) for (const path of ['import', 'render']) {
        const record = { device, path, round, attempts: [] };
        report.pairs.push(record);
        const reason = await collectPair(record, label => {
          const data = browser(label, 'round', device, path, String(round));
          const { started, command, log, trials, failures, hashes, teardowns } = data;
          return { started, command, log, trials, failures, delivered: hashes.delivered, teardowns };
        });
        console.error(round, device, path, record.attempts.length, reason || 'complete');
        if (reason) { report.analysis = { status: 'inconclusive', reason }; return; }
      }
    }
    report.analysis = assessBusy(verifiedPairs(report), count);
    if (report.analysis.status !== 'extend') return;
    report.provisional = report.analysis;
  }
}

// Busy paths have regression guards only. The sole gain target is the separate keyed screen.
function assessBusy(pairs, count) {
  const results = {};
  let regression = false, uncertain = false;
  for (const device of devices) for (const path of ['import', 'render']) {
    const rows = pairs.filter(p => p.device === device && p.path === path)
      .map(p => Object.fromEntries(p.arms.map(arm => [arm.label, arm.trials])));
    assert.equal(rows.length, count);
    const end = bootstrap(rows);
    const result = results[device + '-' + path] = { end, component: bootstrap(rows, 'component'), fixtures: {} };
    for (const [song] of report.fixtures.slice(0, 4)) {
      const fixture = rows.map(({ A, B }) => ({ A: A.filter(r => r.song === song), B: B.filter(r => r.song === song) }));
      result.fixtures[song] = { end: bootstrap(fixture), component: bootstrap(fixture, 'component') };
    }
    result.tail = end.p95.high <= 1 ? 'no worse' : end.p95.low > 1 && count === 10 ? 'regression' : 'inconclusive';
    const slower = end.median.low > 1 || end.p95.low > 1;
    if (device === 'phone') {
      const first = label => summary(rows.slice(0, 5).flatMap(row => row[label]));
      const a = first('A'), b = first('B');
      result.investigate = slower || end.median.ratio > 1 || end.p95.ratio > 1 || b.median > a.median || b.p95 > a.p95;
      if (!result.investigate) continue;
      if (count === 5) uncertain = true;
    }
    if (slower) regression = true;
    if (end.median.high > 1.10) uncertain = true;
  }
  let status = 'clear';
  if (regression || uncertain) status = count === 5 ? 'extend' : regression ? 'reject' : 'defer';
  return { count, status, results, seed, draws };
}

try {
  prepare();
  if (mode === 'proof') proof();
  else await busy();
  if (['reject', 'inconclusive', 'defer'].includes(report.analysis.status)) process.exitCode = 2;
} catch (error) {
  report.failures.push(error.message);
  report.analysis = { status: 'invalid' };
  console.error(error);
  process.exitCode = 1;
} finally {
  report.finished = new Date();
  rmSync(work, { recursive: true, force: true });
  console.log(JSON.stringify(report));
}
