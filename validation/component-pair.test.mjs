import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { digest, legacySchedule, paths, sha, songOrder } from './component-load-calibration.mjs';
import { songs } from './component-load-fixtures.mjs';
import { analyse, bootstrap, devices, finalDecision, order, screen, screenPaths } from './component-pair-stats.mjs';
import { changedInputs, checkAssets, collectPair, verifiedPairs } from './component-pair-window.mjs';

function arm(label, { round, path, device }) {
  const trials = songOrder(round).map(i => ({
    device, path, song: songs[i].title, mount: 2, ready: 4, svg: 5, visible: 6, stable: 10, seek: 12, end: 100, component: 98, ink: 0.6,
  }));
  return { label, before: 0.5, after: 0.5, failures: [], trials };
}
function matched(rounds = 10) {
  const pairs = [];
  for (let round = 0; round < rounds; round++) for (const device of devices) for (const path of paths) {
    const pair = { round, device, path };
    pairs.push({ ...pair, arms: [...order(round)].map(label => arm(label, pair)) });
  }
  return pairs;
}

test('legacy baseline reproduces all 72 archived device, path and song positions', async () => {
  const saved = JSON.parse(await readFile(new URL('./component-load-r1.json', import.meta.url)));
  const actual = [...legacySchedule('baseline')].flatMap(({ device, path, order }) =>
    order.map(i => [device, path, songs[i].title]));
  assert.deepEqual(actual, saved.one.baseline.trials.map(row => row.slice(0, 3)));
});

test('desktop and phone rotate together and retain legacy path and first-round order', () => {
  assert.deepEqual(paths, ['cold', 'keyed', 'same']);
  assert.deepEqual(songOrder(0), [0, 1, 2, 3]);
  assert.deepEqual(songOrder(5), [1, 2, 3, 0]);
  const pairs = matched();
  assert.deepEqual(pairs.slice(6, 12).map(p => p.arms.map(a => a.label).join('')), Array(6).fill('BA'));
  const result = analyse(pairs, 'aa', 10);
  assert.equal(result.status, 'calibrated');
  assert.equal(result.results['phone-same'].end.median.low, 1);
  assert.equal(result.results['desktop-cold'].end.p95.high, 1);
});

function compare(factors, commonTail = false) {
  return bootstrap(factors.map(factor => ({
    A: [100, 100, 100, commonTail ? 200 : 100].map(end => ({ end })),
    B: (Array.isArray(factor) ? factor : Array(4).fill(factor)).map((f, i) => ({ end: commonTail && i === 3 ? 200 : 100 * f })),
  })));
}

test('a false gain or a confirmed regression invalidates the entire sham window', () => {
  const pairs = matched();
  for (const pair of pairs) {
    if (pair.device !== 'desktop') continue;
    const b = pair.arms.find(arm => arm.label === 'B');
    const end = pair.path === 'cold' ? 45 : pair.path === 'keyed' ? 125 : 100;
    for (const trial of b.trials) Object.assign(trial, { end, component: end - trial.mount });
  }
  const result = analyse(pairs, 'aa', 10);
  assert.equal(result.status, 'invalid');
  assert.deepEqual(result.reasons, ['desktop-cold false gain', 'desktop-keyed sham regression']);
});

test('whole-round draws preserve correlation, even medians and noisy null uncertainty', () => {
  const factors = Array(5).fill([0.8, 1.2]).flat();
  const nullCase = compare(factors);
  assert.deepEqual(nullCase, compare(factors));
  assert.deepEqual(nullCase.median, { ratio: 1, changePct: 0, low: 0.8, high: 1.2 });
  assert.equal(screen([compare(factors, true)], [nullCase]), 'defer');
  const paired = bootstrap(factors.map(end => ({ A: [{ end }], B: [{ end: end / 2 }] })));
  assert.equal(paired.median.high, 0.5);
  assert.equal(paired.p95.low, 0.5);
});

test('screen and final separate gains, non-inferiority, provisional regressions and a slow tail', () => {
  const fast = compare(Array(10).fill(0.45));
  const same = compare(Array(10).fill(1));
  assert.equal(finalDecision(fast), 'met');
  assert.equal(finalDecision(same), 'missed');
  assert.equal(screen([same, fast], [fast]), 'advance');
  assert.equal(screen([same], [same]), 'defer');
  const slow = compare(Array(10).fill([0.4, 0.4, 0.4, 1.2]));
  assert.equal(slow.median.ratio, 0.4);
  assert.equal(slow.p95.low, 1.2);
  assert.equal(finalDecision(slow), 'missed');
  assert.equal(screen([slow], [fast]), 'reject');
  const first = compare(Array(5).fill(1.2));
  assert.equal(screen([first], [first]), 'extend');
  assert.throws(() => finalDecision(first), /ten rounds/);
  const mixed = compare(Array(5).fill(1.2).concat(Array(5).fill(0.4)), true);
  assert.equal(screen([mixed], [mixed]), 'defer');
  assert.equal(finalDecision(mixed), 'inconclusive');
});

test('missing, failed, reordered, overloaded and corrupt trials cannot reach decisions', () => {
  for (const change of [
    p => p.pop(), p => p[0].arms.reverse(), p => p[0].arms[1].failures.push('seek'),
    p => p[0].arms[1].after = 0.751, p => p[0].arms[0].trials.reverse(),
    p => p[0].arms[0].trials.pop(), p => p[0].arms[0].trials[0].component = 12,
    p => p[0].arms[0].trials[0].ink = null, p => p[0].arms[0].trials[0].end = NaN,
  ]) {
    const pairs = matched();
    change(pairs);
    assert.throws(() => analyse(pairs, 'aa', 10));
  }
});

test('actual served bytes and rejected attempts are checked on replay', () => {
  const delivered = { '/host.html': sha('host'), '/reader.js': sha('reader') };
  const hash = digest(Object.entries(delivered));
  checkAssets(delivered, hash);
  assert.throws(() => checkAssets({ ...delivered, '/reader.js': sha('other') }, hash), /asset mismatch/);
  const build = { delivered, outputs: delivered, hashes: { bundle: hash, delivered: hash, harness: 'abc' } };
  const { arms, ...pair } = matched()[0];
  for (const a of arms) a.delivered = hash;
  const attempt = { arms, wait: [{ load: 0.4 }] };
  const report = { mode: 'aa', failures: [], builds: { A: build, B: structuredClone(build) }, harness: { digest: 'abc' },
    pairs: [{ ...pair, attempts: [structuredClone(attempt), attempt] }] };
  const first = report.pairs[0].attempts[0];
  assert.throws(() => verifiedPairs(report), /unexplained retry/);
  first.arms[0].after = 1;
  first.reason = 'load above ceiling';
  assert.equal(verifiedPairs(report).length, 1);
  first.arms[0].failures.push('failed');
  assert.throws(() => verifiedPairs(report));
  first.arms[0].failures.pop();
  report.builds.B.delivered['/reader.js'] = sha('other');
  assert.throws(() => verifiedPairs(report), /build mismatch/);
  report.mode = 'screen';
  assert.throws(() => verifiedPairs(report), /served asset mismatch/);
});

test('T2 runtime and warmup test are allowed together, unrelated inputs are rejected', () => {
  const lib = 'packages/pepperscore/src/lib/';
  const runtime = lib + 'verovio-runtime.ts', warmup = lib + 'verovio-warmup.test.ts';
  const base = { [runtime]: sha('runtime'), [warmup]: sha('warmup') };
  const candidate = { [runtime]: sha('changed runtime'), [warmup]: sha('changed test') };
  assert.deepEqual(changedInputs(base, candidate), [runtime, warmup]);
  for (const name of ['verovio.worker.ts', 'verovio-protocol.ts', 'render.ts', 'render.test.ts']) {
    assert.deepEqual(changedInputs(base, { ...base, [lib + name]: 'new' }), [lib + name]);
  }
  for (const name of [lib + 'verovio-warmup.ts', lib + 'other.test.ts', 'verovio-warmup.test.ts', 'package-lock.json']) {
    assert.throws(() => changedInputs(base, { ...candidate, [name]: 'new' }));
    assert.throws(() => changedInputs({ ...base, [name]: 'old' }, candidate));
  }
});

test('minimal reveal requires both files in either order and no other changes', () => {
  const src = 'packages/pepperscore/src/';
  const component = src + 'components/PepperScore.tsx', styles = src + 'styles.css';
  const candidate = { [component]: 'new component', [styles]: 'new styles' };
  for (const [first, second] of [[component, styles], [styles, component]]) {
    const base = { [first]: 'old', [second]: 'old' };
    assert.deepEqual(changedInputs(base, base), []);
    assert.deepEqual(changedInputs(base, candidate), [first, second]);
    assert.throws(() => changedInputs(base, { ...base, [first]: 'new' }));
    for (const extra of [src + 'lib/verovio-runtime.ts', src + 'lib/verovio-warmup.test.ts',
      src + 'lib/verovio.worker.ts', src + 'lib/render.ts', src + 'styles.css.bak',
      src + 'components/Other.tsx', 'styles.css', 'package.json']) {
      assert.throws(() => changedInputs(base, { ...base, [first]: 'new', [extra]: 'new' }));
      assert.throws(() => changedInputs(base, { ...candidate, [extra]: 'new' }));
      assert.throws(() => changedInputs({ ...base, [extra]: 'old' }, candidate));
    }
  }
});

test('targets must be declared before collecting visible screens', () => {
  assert.deepEqual(screenPaths('keyed'), ['keyed']);
  assert.deepEqual(screenPaths('visible', ['same', 'cold']), ['same', 'cold']);
  for (const names of [[], ['other'], ['same', 'same'], ['same', '']]) {
    assert.throws(() => screenPaths('visible', names), /distinct target paths/);
  }
  assert.throws(() => screenPaths('keyed', ['cold']));
});

function setTimes(pairs, name, values, tail = 200) {
  for (const { device, path, arms, round } of pairs) {
    if (device + '-' + path !== name) continue;
    for (const { label, trials } of arms) {
      const [typical, slow] = label === 'A' ? [100, 200] : [values[round], tail];
      for (const [i, t] of trials.entries()) {
        t.end = i === 3 ? slow : typical;
        t.component = t.end - t.mount;
      }
    }
  }
}

test('single visible target can advance, every declared path must independently gain', () => {
  const pairs = matched();
  for (const { path, device, arms } of pairs) {
    if (device !== 'desktop' || path !== 'same') continue;
    for (const t of arms.find(a => a.label === 'A').trials) t.visible = t.stable = 12;
  }
  const single = analyse(pairs, 'screen', 10, 'visible', ['same']);
  assert.equal(single.status, 'advance');
  assert.deepEqual(single.targets, { same: { gain: true, status: 'advance' } });
  const multi = analyse(pairs, 'screen', 10, 'visible', ['same', 'cold']);
  assert.equal(multi.status, 'defer');
  assert.equal(multi.targets.same.status, 'advance');
  assert.equal(multi.targets.cold.status, 'defer');
  assert.equal(analyse(pairs, 'screen', 10, 'visible', ['cold']).status, 'defer');
  setTimes(pairs, 'desktop-keyed', Array(10).fill(100), 240);
  assert.equal(analyse(pairs, 'screen', 10, 'visible', ['same']).status, 'reject');
});

test('only desktop routinely needs the 1.10 median bound', () => {
  const pairs = matched(5);
  setTimes(pairs, 'desktop-keyed', Array(5).fill(70));
  const noisy = [80, 80, 80, 80, 120];
  setTimes(pairs, 'phone-same', noisy);
  const result = analyse(pairs, 'screen', 5, 'keyed');
  assert.equal(result.results['phone-same'].end.median.high, 1.2);
  assert.equal(result.results['phone-same'].investigate, false);
  assert.equal(result.status, 'advance');
  setTimes(pairs, 'desktop-same', noisy);
  assert.equal(analyse(pairs, 'screen', 5, 'keyed').status, 'extend');
});

test('phone median and p95 signals extend once and keep the first five rounds', () => {
  const pairs = matched();
  setTimes(pairs, 'desktop-keyed', Array(10).fill(70));
  setTimes(pairs, 'phone-cold', [120, 120, 120, 80, 80, 80, 80, 80, 80, 80]);
  const first = analyse(pairs.filter(p => p.round < 5), 'screen', 5, 'keyed');
  assert.equal(first.status, 'extend');
  assert.equal(first.results['phone-cold'].investigate, true);
  const all = analyse(pairs, 'screen', 10, 'keyed');
  assert.equal(all.results['phone-cold'].end.median.ratio, 0.8);
  assert.equal(all.results['phone-cold'].investigate, true);
  assert.equal(all.status, 'defer');
  setTimes(pairs, 'phone-cold', Array(10).fill(100), 220);
  assert.equal(analyse(pairs.filter(p => p.round < 5), 'screen', 5, 'keyed').status, 'extend');
  assert.equal(analyse(pairs, 'screen', 10, 'keyed').status, 'reject');
  setTimes(pairs.filter(p => p.round >= 3), 'phone-cold', Array(10).fill(100));
  const uncertain = analyse(pairs, 'screen', 10, 'keyed');
  assert.equal(uncertain.results['phone-cold'].end.p95.ratio, 1.1);
  assert.equal(uncertain.results['phone-cold'].tail, 'inconclusive');
  assert.equal(uncertain.status, 'advance');
});

function simulation(load) {
  let time = 0;
  const record = { device: 'phone', path: 'same', round: 1, attempts: [] };
  const clock = { load, now: () => time, sleep: ms => { time += ms; } };
  return { record, clock };
}

test('preflight waits up to 15 minutes without spending retries', async () => {
  const { record, clock } = simulation(() => 0.76);
  assert.match(await collectPair(record, assert.fail, clock), /15 minutes/);
  assert.equal(clock.now(), 900000);
  assert.equal(record.attempts.length, 1);
  assert.equal(record.attempts[0].arms.length, 0);
});

test('overload replaces the entire pair in the same order and stops after two retries', async () => {
  for (const exhausted of [true, false]) {
    let calls = 0;
    const { record, clock } = simulation(() => ++calls === 1 || (calls % 5 === 4 && (exhausted || calls < 10)) ? 0.9 : 0.75);
    const reason = await collectPair(record, (label, pair) => ({ trials: arm(label, pair).trials, failures: [] }), clock);
    assert.equal(reason, exhausted ? 'two retries exhausted' : undefined);
    assert.equal(record.attempts.length, 3);
    assert.equal(clock.now(), 15000);
    for (const attempt of record.attempts) assert.deepEqual(attempt.arms.map(a => a.label), ['B', 'A']);
  }
});

test('correctness failures block even a loaded pair', async () => {
  const { record, clock } = simulation(() => 0.5);
  await assert.rejects(collectPair(record, () => ({ failures: ['seek'] }), clock), /correctness/);
  assert.deepEqual(record.attempts[0].arms[0].failures, ['seek']);
  assert.equal(record.attempts.length, 1);
});
