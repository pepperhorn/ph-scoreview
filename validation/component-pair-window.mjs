import assert from 'node:assert/strict';
import { setTimeout as sleep } from 'node:timers/promises';
import { availableParallelism, loadavg } from 'node:os';
import { digest, paths } from './component-load-calibration.mjs';
import { ceiling, devices, order, validateTrials } from './component-pair-stats.mjs';

const limit = 15 * 60 * 1000;
const system = { now: () => performance.now(), sleep, load: () => loadavg()[0] / availableParallelism() };

export function isRevealChange(changed) {
  return changed.length === 2 && changed.includes('packages/pepperscore/src/components/PepperScore.tsx') &&
    changed.includes('packages/pepperscore/src/styles.css');
}

export function changedInputs(a, b) {
  const names = new Set([...Object.keys(a), ...Object.keys(b)]);
  const changed = [...names].filter(name => a[name] !== b[name]);
  if (isRevealChange(changed)) return changed;
  for (const name of changed) {
    if (name === 'packages/pepperscore/src/lib/verovio-warmup.test.ts') continue;
    assert.match(name, /^packages\/pepperscore\/src\/lib\/(verovio-runtime|verovio\.worker|verovio-protocol|render)(\.test)?\.ts$/);
  }
  return changed;
}

export function checkAssets(assets, expected) {
  assert.ok(Object.keys(assets).length && Object.values(assets).every(hash => /^[a-f0-9]{64}$/.test(hash)) &&
    digest(Object.entries(assets)) === expected, 'served asset mismatch');
}

export async function collectPair(record, run, clock = system) {
  const { round } = record;
  const start = clock.now();
  for (let retry = 0; retry <= 2; retry++) {
    const wait = [];
    const attempt = { wait, arms: [] };
    record.attempts.push(attempt);
    const deadline = clock.now() + limit;
    while (true) {
      const load = clock.load();
      const now = clock.now();
      wait.push({ elapsed: Math.round(now - start), load });
      if (now >= deadline) {
        attempt.reason = 'no quiet window in 15 minutes';
        return attempt.reason;
      }
      if (load >= 0 && load <= ceiling) break;
      await clock.sleep(Math.min(15000, deadline - now));
    }
    for (const label of order(round)) {
      const arm = { label, before: clock.load() };
      attempt.arms.push(arm);
      try {
        Object.assign(arm, await run(label, record));
        assert.equal(arm.failures.length, 0, 'correctness failure');
        validateTrials(record, arm.trials);
      } catch (error) {
        attempt.reason = error.message;
        throw error;
      } finally {
        arm.after = clock.load();
      }
    }
    if (attempt.arms.every(arm => [arm.before, arm.after].every(load => load >= 0 && load <= ceiling))) return;
    attempt.reason = 'load above ceiling';
  }
  return 'two retries exhausted';
}

export async function collectRounds(report, run, from, to) {
  for (let round = from; round < to; round++) {
    for (const device of devices) {
      for (const path of paths) {
        const record = { round, device, path, attempts: [] };
        report.pairs.push(record);
        const reason = await collectPair(record, run);
        console.error(round, device, path, record.attempts.length, reason || 'complete');
        if (reason) return reason;
      }
    }
  }
}

// Recheck rejected attempts too. A correctness failure cannot disappear
// behind a load retry or a previously saved calibration verdict.
export function verifiedPairs(report) {
  const { builds, mode } = report;
  assert.equal(report.failures.length, 0);
  if (mode === 'aa') assert.deepEqual(builds.A, builds.B, 'A/A build mismatch');
  for (const build of Object.values(builds)) {
    checkAssets(build.outputs, build.hashes.bundle);
    checkAssets(build.delivered, build.hashes.delivered);
    for (const [name, hash] of Object.entries(build.delivered)) assert.equal(hash, build.outputs[name], name);
    assert.equal(build.hashes.harness, report.harness.digest);
  }
  return report.pairs.map(({ device, path, round, attempts }) => {
    assert.ok(attempts.length >= 1 && attempts.length <= 3, 'invalid retry count');
    for (const [index, attempt] of attempts.entries()) {
      assert.equal(attempt.arms.map(a => a.label).join(''), order(round));
      assert.ok(attempt.wait.at(-1).load <= ceiling, 'missing preflight');
      for (const arm of attempt.arms) {
        assert.equal(arm.failures.length, 0);
        assert.equal(arm.delivered, builds[arm.label].hashes.delivered, 'served asset mismatch');
        validateTrials({ device, path, round }, arm.trials);
      }
      const invalid = attempt.arms.some(a => a.before > ceiling || a.after > ceiling);
      assert.equal(invalid, index < attempts.length - 1, 'unexplained retry or overload');
      assert.equal(attempt.reason, invalid ? 'load above ceiling' : undefined);
    }
    return { device, path, round, arms: attempts.at(-1).arms };
  });
}
