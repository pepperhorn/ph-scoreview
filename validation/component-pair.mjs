// node validation/component-pair.mjs aa BASE_SHA > aa.json
// node validation/component-pair.mjs screen BASE_SHA CANDIDATE_SHA aa.json keyed|visible
// node validation/component-pair.mjs final BASE_SHA CANDIDATE_SHA aa.json
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { digest, sha } from './component-load-calibration.mjs';
import { songs } from './component-load-fixtures.mjs';
import { analyse } from './component-pair-stats.mjs';
import { checkAssets, collectRounds, verifiedPairs } from './component-pair-window.mjs';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trimEnd();
const [mode, base, other, calibration, target] = process.argv.slice(2);
const revisions = { A: base, B: mode === 'aa' ? base : other };
const harness = git('rev-parse', 'HEAD');
const work = mkdtempSync(join(tmpdir(), 'component-pair-'));
const report = {
  mode, target, started: new Date(), command: 'node validation/component-pair.mjs ' + process.argv.slice(2).join(' '), npm: execFileSync('npm', ['-v'], { encoding: 'utf8' }).trim(),
  harness: { revision: harness }, fixtures: songs.map(({ title, xml }) => [title, sha(xml)]),
  builds: {}, pairs: [], failures: [],
};
const inputs = ['package.json', 'package-lock.json', 'vite.config.mjs', 'packages/pepperscore',
  'packages/*/package.json', 'apps/*/package.json', 'packages/pepperscore-sounds-complete/fonts/Bravura.woff2'];
const sources = ['validation/component-load*.js', 'validation/component-load*.mjs', 'validation/component-load.html',
  'validation/component-pair*.mjs'];

function archive(revision, paths) {
  return execFileSync('git', ['archive', revision, ...paths], { maxBuffer: 64 * 1024 ** 2 });
}

function extract(cwd, bytes) {
  const names = execFileSync('tar', ['-xvf', '-'], { cwd, input: bytes, encoding: 'utf8' }).trim().split('\n');
  const entries = names.filter(name => !name.endsWith('/')).sort().map(name => [name, sha(readFileSync(join(cwd, name)))]);
  return { archive: sha(bytes), files: Object.fromEntries(entries), digest: digest(entries) };
}

function environment(data) {
  const keys = ['node', 'vite', 'react', 'chromium', 'cpu', 'cores', 'kernel', 'available', 'profile', 'transport', 'viewports', 'timeout'];
  return Object.fromEntries(keys.map(key => [key, data[key]]));
}

function prepare() {
  assert.ok(['aa', 'screen', 'final'].includes(mode), 'expected aa, screen or final');
  if (mode === 'screen') assert.ok(['keyed', 'visible'].includes(target), 'missing target stage');
  assert.equal(git('status', '--porcelain'), '', 'commit the harness before pairing');
  const overlay = archive(harness, sources);
  for (const [label, revision] of Object.entries(revisions)) {
    assert.match(revision, /^[a-f0-9]{40}$/);
    assert.equal(git('rev-parse', revision + '^{commit}'), revision);
    const cwd = join(work, label);
    mkdirSync(cwd);
    const source = extract(cwd, archive(revision, inputs));
    const manifest = extract(cwd, overlay);
    manifest.digest = digest(Object.entries(manifest.files).map(([path, hash]) => [path.slice('validation/'.length), hash]));
    if (label === 'A') Object.assign(report.harness, manifest);
    else assert.deepEqual(manifest.files, report.harness.files);
    const commands = [['ci'], ['run', 'build', '-w', 'pepperscore']];
    const build = report.builds[label] = { revision, source, commands: commands.map(args => 'npm ' + args.join(' ')) };
    for (const args of commands) execFileSync('npm', args, { cwd, stdio: ['ignore', 2, 2] });
    const args = ['validation/component-load.mjs', 'manifest'];
    build.commands.push('node ' + args.join(' '));
    const data = JSON.parse(execFileSync(process.execPath, args, { cwd }));
    report.environment ??= environment(data);
    assert.deepEqual(environment(data), report.environment);
    assert.deepEqual(data.fixtures, report.fixtures);
    const { harness: code, dist, bundle } = data.hashes;
    assert.equal(code, report.harness.digest);
    build.hashes = { harness: code, dist, bundle };
    build.outputs = data.outputs;
    checkAssets(build.outputs, bundle);
  }
  const { A, B } = report.builds;
  const files = new Set([...Object.keys(A.source.files), ...Object.keys(B.source.files)]);
  report.changed = [...files].filter(name => A.source.files[name] !== B.source.files[name]);
  for (const name of report.changed) assert.match(name, /^packages\/pepperscore\/src\/lib\/(verovio-runtime|verovio\.worker|verovio-protocol|render)(\.test)?\.ts$/);
  if (!report.changed.length) assert.deepEqual(A.hashes, B.hashes, 'same inputs produced different bundles');
  if (mode === 'aa') assert.deepEqual(A, B);
  else {
    const bytes = readFileSync(calibration);
    const sham = JSON.parse(bytes);
    assert.equal(sham.mode, 'aa');
    assert.equal(analyse(verifiedPairs(sham), 'aa', 10).status, 'calibrated', 'invalid A/A window');
    assert.deepEqual(sham.harness.files, report.harness.files);
    assert.deepEqual(sham.environment, report.environment);
    assert.equal(sham.npm, report.npm);
    assert.deepEqual(sham.fixtures, report.fixtures);
    assert.deepEqual(sham.builds.A.source.files, A.source.files);
    report.calibration = { sha256: sha(bytes), hashes: sham.builds.A.hashes };
  }
}

function run(label, { device, path, round }) {
  const cwd = join(work, label);
  const args = ['validation/component-load.mjs', 'round', device, String(round), path];
  const child = spawnSync(process.execPath, args, { cwd, encoding: 'utf8', maxBuffer: 8 * 1024 ** 2 });
  if (!child.stdout) throw new Error(child.error?.message || child.stderr || 'missing arm output');
  const data = JSON.parse(child.stdout);
  const { hashes, trials, failures, delivered } = data;
  const arm = { command: 'node ' + args.join(' '), started: data.started, trials, failures, delivered: hashes.delivered };
  try {
    assert.equal(child.status, 0, child.stderr);
    assert.equal(data.round, round);
    assert.deepEqual(data.fixtures, report.fixtures);
    assert.deepEqual(environment(data), report.environment);
    checkAssets(delivered, hashes.delivered);
    const build = report.builds[label];
    for (const [name, hash] of Object.entries(delivered)) assert.equal(hash, build.outputs[name], name);
    build.hashes.delivered ??= hashes.delivered;
    build.hashes.servedJS ??= hashes.servedJS;
    build.delivered ??= delivered;
    assert.deepEqual(hashes, build.hashes, 'build or served assets changed');
    if (report.calibration && label === 'A') assert.deepEqual(hashes, report.calibration.hashes);
    const { A, B } = report.builds;
    if (!report.changed.length && A.delivered && B.delivered) assert.deepEqual(A.delivered, B.delivered, 'served asset mismatch');
  } catch (error) {
    failures.push({ error: error.message, hashes, delivered });
  }
  return arm;
}

try {
  prepare();
  let from = 0;
  for (const count of mode === 'screen' ? [5, 10] : [10]) {
    const reason = await collectRounds(report, run, from, count);
    if (reason) {
      report.analysis = { status: 'inconclusive', reasons: [reason] };
      break;
    }
    report.analysis = analyse(verifiedPairs(report), mode, count, target);
    if (report.analysis.status !== 'extend') break;
    report.provisional = report.analysis;
    from = count;
  }
  if (['inconclusive', 'invalid', 'defer'].includes(report.analysis.status)) process.exitCode = 2;
} catch (error) {
  report.failures.push(error.message);
  report.analysis = { status: 'invalid', reasons: report.failures };
  console.error(error);
  process.exitCode = 1;
} finally {
  report.finished = new Date();
  rmSync(work, { recursive: true, force: true });
  console.log(JSON.stringify(report));
}
