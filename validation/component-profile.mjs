// Reserved window only: node validation/component-profile.mjs collect > profile.json
// Offline: node validation/component-profile.mjs analyse profile.json
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { digest, rounds, sha } from './component-load-calibration.mjs';
import { songs } from './component-load-fixtures.mjs';
import { checkAssets, collectRounds } from './component-pair-window.mjs';
import { analyseProfile, profileArm } from './component-profile-analysis.mjs';

const base = '30d8008c9149fa49d85b59e982689cb202d6e27e';
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trimEnd();
const inputs = ['package.json', 'package-lock.json', 'vite.config.mjs', 'packages/pepperscore',
  'packages/*/package.json', 'apps/*/package.json', 'packages/pepperscore-sounds-complete/fonts/Bravura.woff2'];
const sources = ['validation/component-load*.js', 'validation/component-load*.mjs',
  'validation/component-load.html', 'validation/component-pair*.mjs'];
const host = 'validation/component-load.mjs';

function extract(cwd, revision, paths) {
  const bytes = execFileSync('git', ['archive', revision, ...paths], { maxBuffer: 64 * 1024 ** 2 });
  const names = execFileSync('tar', ['-xvf', '-'], { cwd, input: bytes, encoding: 'utf8' }).trim().split('\n');
  const files = names.filter(name => !name.endsWith('/')).sort().map(name => [name, sha(readFileSync(join(cwd, name)))]);
  return { revision, archive: sha(bytes), files: Object.fromEntries(files), digest: digest(files) };
}

function environment(data) {
  const keys = ['node', 'vite', 'react', 'chromium', 'cpu', 'cores', 'kernel', 'available', 'profile', 'transport', 'viewports', 'timeout'];
  return Object.fromEntries(keys.map(key => [key, data[key]]));
}

function prepare(work, report) {
  assert.equal(git('status', '--porcelain'), '', 'commit the profiler first');
  assert.equal(git('rev-parse', 'origin/orch/0036-t5-paired-load'), base);
  git('merge-base', '--is-ancestor', base, 'HEAD');
  git('diff', '--exit-code', base, 'HEAD', '--', ...inputs, ...sources);
  const head = git('rev-parse', 'HEAD');
  for (const label of ['A', 'B']) {
    const cwd = join(work, label);
    mkdirSync(cwd);
    const source = extract(cwd, base, inputs);
    const harness = extract(cwd, base, sources);
    harness.digest = digest(Object.entries(harness.files).map(([name, hash]) => [name.slice('validation/'.length), hash]));
    const profiler = extract(cwd, head, ['validation/component-profile*.mjs']);
    report.harness ??= harness;
    report.profiler ??= profiler;
    assert.deepEqual(report.harness, harness);
    assert.deepEqual(report.profiler, profiler);
    const build = report.builds[label] = { revision: base, source, commands: [] };
    for (const args of [['ci'], ['run', 'build', '-w', 'pepperscore']]) {
      build.commands.push('npm ' + args.join(' '));
      execFileSync('npm', args, { cwd, stdio: ['ignore', 2, 2] });
    }
    build.commands.push('node ' + host + ' manifest');
    const data = JSON.parse(execFileSync(process.execPath, [host, 'manifest'], { cwd }));
    report.environment ??= environment(data);
    assert.deepEqual(environment(data), report.environment);
    assert.deepEqual(data.fixtures, report.fixtures);
    const { harness: code, dist, bundle } = data.hashes;
    assert.equal(code, harness.digest);
    build.hashes = { harness: code, dist, bundle };
    build.outputs = data.outputs;
    checkAssets(build.outputs, bundle);
  }
  assert.deepEqual(report.builds.A, report.builds.B);
}

function run(work, report, label, { device, round, path }) {
  const cwd = join(work, label);
  const file = join(cwd, 'profile.ndjson');
  rmSync(file, { force: true });
  const args = [host, 'round', device, String(round), path];
  if (label === 'B') args.unshift('--import', './validation/component-profile-observe.mjs');
  const child = spawnSync(process.execPath, args, { cwd, encoding: 'utf8', maxBuffer: 8 * 1024 ** 2 });
  const arm = { command: 'node ' + args.join(' '), failures: [] };
  try {
    if (existsSync(file)) {
      arm.traces = [];
      for (const line of readFileSync(file, 'utf8').trim().split('\n')) arm.traces.push(JSON.parse(line));
    }
    const data = JSON.parse(child.stdout);
    const { hashes, trials, failures, delivered } = data;
    Object.assign(arm, { started: data.started, trials, failures, delivered: hashes.delivered });
    assert.equal(child.status, 0, child.stderr);
    assert.equal(data.round, round);
    assert.deepEqual(data.fixtures, report.fixtures);
    assert.deepEqual(environment(data), report.environment);
    const build = report.builds[label];
    checkAssets(delivered, hashes.delivered);
    for (const [name, hash] of Object.entries(delivered)) assert.equal(hash, build.outputs[name], name);
    build.hashes.delivered ??= hashes.delivered;
    build.hashes.servedJS ??= hashes.servedJS;
    build.delivered ??= delivered;
    assert.deepEqual(hashes, build.hashes);
    if (report.builds.A.delivered && report.builds.B.delivered) assert.deepEqual(report.builds.A, report.builds.B);
    if (label === 'B') profileArm(path, trials, arm.traces);
    else assert.equal(arm.traces, undefined);
  } catch (error) {
    arm.failures.push({ error: error.message, stderr: child.stderr, stdout: child.stdout });
  }
  return arm;
}

async function collect() {
  const work = mkdtempSync(join(tmpdir(), 'component-profile-'));
  const report = { mode: 'profile', started: new Date(), command: 'node validation/component-profile.mjs collect',
    npm: execFileSync('npm', ['-v'], { encoding: 'utf8' }).trim(), fixtures: songs.map(s => [s.title, sha(s.xml)]),
    builds: {}, pairs: [], failures: [] };
  try {
    prepare(work, report);
    const reason = await collectRounds(report, run.bind(null, work, report), 0, rounds);
    if (reason) {
      report.analysis = { status: 'inconclusive', reason };
      process.exitCode = 2;
    } else report.analysis = analyseProfile(report);
  } catch (error) {
    report.failures.push(error.message);
    report.analysis = { status: 'invalid' };
    console.error(error);
    process.exitCode = 1;
  } finally {
    report.finished = new Date();
    console.log(JSON.stringify(report));
    rmSync(work, { recursive: true, force: true });
  }
}

const [mode, file] = process.argv.slice(2);
if (mode === 'collect' && !file) await collect();
else if (mode === 'analyse' && file) console.log(JSON.stringify(analyseProfile(JSON.parse(readFileSync(file)))));
else throw new Error('expected collect or analyse REPORT');
