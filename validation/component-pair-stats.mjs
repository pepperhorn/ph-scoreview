import assert from 'node:assert/strict';
import { paths, songOrder, summary } from './component-load-calibration.mjs';
import { songs } from './component-load-fixtures.mjs';

export const seed = 0x00360005;
export const draws = 10000;
export const devices = ['desktop', 'phone'];
export const order = round => round % 2 ? 'BA' : 'AB';
export const ceiling = 0.75;

export function validateTrials({ device, path, round }, trials) {
  assert.equal(trials.length, 4, 'incomplete arm');
  for (const [i, song] of songOrder(round).entries()) {
    const row = trials[i];
    assert.ok(row.device === device && row.path === path && row.song === songs[song].title, 'unmatched trial');
    const times = [row.mount, row.svg, row.visible, row.stable, row.seek, row.end];
    assert.ok(times.every((ms, j) => Number.isFinite(ms) && ms >= (j ? times[j - 1] : 0)) &&
      Number.isFinite(row.ready) && row.ready >= row.mount && row.ready <= row.stable &&
      row.component > 0 && Number.isFinite(row.component) && Math.abs(row.end - row.mount - row.component) < 0.051 &&
      Number.isFinite(row.ink) && row.ink >= 0.35 && row.ink <= 1, 'invalid milestones or ink');
  }
}

// One index selects both arms and all four songs. Resetting the generator
// uses the same draws across clocks and paths for a given round count.
export function bootstrap(pairs, key = 'end') {
  assert.ok([5, 10].includes(pairs.length), 'expected five or ten matched rounds');
  let state = seed;
  function sample() {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return pairs[Math.floor(state / 2 ** 32 * pairs.length)];
  }
  function measure(rows, label) {
    return summary(rows.flatMap(pair => pair[label]), key);
  }
  const a = measure(pairs, 'A'), b = measure(pairs, 'B');
  const ratios = { median: [], p95: [] };
  for (let i = 0; i < draws; i++) {
    const rows = Array.from({ length: pairs.length }, sample);
    const left = measure(rows, 'A'), right = measure(rows, 'B');
    ratios.median.push(right.median / left.median);
    ratios.p95.push(right.p95 / left.p95);
  }
  function interval(stat) {
    const values = ratios[stat].sort((a, b) => a - b);
    const ratio = b[stat] / a[stat];
    return { ratio, changePct: (ratio - 1) * 100, low: values[draws * 0.025 - 1], high: values[draws * 0.975 - 1] };
  }
  return { a, b, median: interval('median'), p95: interval('p95') };
}

export function finalDecision({ a, median, p95 }) {
  assert.ok(a.n >= 40, 'final requires ten rounds');
  if (median.high <= 0.5 && p95.high <= 1) return 'met';
  if (median.low > 0.5 || p95.low > 1) return 'missed';
  return 'inconclusive';
}

const regression = stats => stats.median.low > 1 || stats.p95.low > 1;
const gain = stats => stats.median.ratio <= 0.95 && stats.median.high < 1;

export function screenPaths(stage, selected = []) {
  if (stage === 'keyed' && !selected.length) return ['keyed'];
  assert.ok(stage === 'visible' && selected.length && selected.every(path => paths.includes(path)) &&
    new Set(selected).size === selected.length, 'expected keyed or visible followed by distinct target paths');
  return selected;
}

// Once the first five rounds trigger an investigation, keep that path in
// the ten-round decision even if its point estimates have since improved.
function phoneSignal(rows, end) {
  if (end.median.ratio > 1 || end.p95.ratio > 1 || regression(end)) return true;
  if (rows.length === 5) return false;
  const first = rows.slice(0, 5);
  const a = summary(first.flatMap(pair => pair.A));
  const b = summary(first.flatMap(pair => pair.B));
  return b.median > a.median || b.p95 > a.p95;
}

export function screen(ends, targets, investigations = []) {
  const five = ends[0].a.n === 20;
  const guarded = [...ends, ...investigations];
  assert.ok(targets.length && [...guarded, ...targets].every(s => s.a.n === (five ? 20 : 40)), 'unmatched screen');
  if (five && investigations.length) return 'extend';
  if (guarded.some(regression)) return five ? 'extend' : 'reject';
  if (guarded.some(s => s.median.high > 1.10) || !targets.every(gain)) return five ? 'extend' : 'defer';
  return 'advance';
}

export function analyse(pairs, mode, count, target, selected) {
  assert.ok(['aa', 'screen', 'final'].includes(mode));
  assert.ok(count === 10 || (mode === 'screen' && count === 5));
  const requested = mode === 'screen' ? screenPaths(target, selected) : [];
  const groups = {};
  const reasons = [];
  let index = 0;
  for (let round = 0; round < count; round++) {
    for (const device of devices) {
      for (const path of paths) {
        const pair = pairs[index++];
        assert.ok(pair && pair.device === device && pair.path === path && pair.round === round &&
          pair.arms.map(a => a.label).join('') === order(round), 'missing or disordered pair');
        const rows = {};
        for (const arm of pair.arms) {
          assert.ok(!arm.failures.length && [arm.before, arm.after].every(load =>
            Number.isFinite(load) && load >= 0 && load <= ceiling), 'failed or overloaded arm');
          validateTrials(pair, arm.trials);
          rows[arm.label] = arm.trials;
        }
        (groups[device + '-' + path] ??= []).push(rows);
      }
    }
  }
  assert.equal(index, pairs.length, 'unexpected pairs');
  const results = {};
  const ends = [], investigations = [];
  for (const [name, rows] of Object.entries(groups)) {
    const end = bootstrap(rows);
    const result = results[name] = { end, component: bootstrap(rows, 'component') };
    result.fixtures = {};
    for (const { title } of songs.slice(0, 4)) {
      const fixture = rows.map(({ A, B }) => ({ A: A.filter(t => t.song === title), B: B.filter(t => t.song === title) }));
      result.fixtures[title] = { end: bootstrap(fixture), component: bootstrap(fixture, 'component') };
    }
    if (mode === 'aa') {
      if (gain(end)) reasons.push(name + ' false gain');
      if (regression(end)) reasons.push(name + ' sham regression');
    } else if (mode === 'final') {
      result.decision = finalDecision(end);
    } else {
      if (name.startsWith('desktop-')) ends.push(end);
      else {
        result.investigate = phoneSignal(rows, end);
        if (result.investigate) investigations.push(end);
      }
      result.tail = end.p95.high <= 1 ? 'no worse' : end.p95.low > 1 && count === 10 ? 'regression' : 'inconclusive';
      if (target === 'visible') result.visible = bootstrap(rows, 'visible');
    }
  }
  let status;
  if (mode === 'aa') status = reasons.length ? 'invalid' : 'calibrated';
  if (mode === 'screen') {
    const targets = {};
    const stage = target === 'keyed' ? 'end' : 'visible';
    const metrics = requested.map(path => results['desktop-' + path][stage]);
    for (const [i, path] of requested.entries()) {
      const metric = metrics[i];
      targets[path] = { gain: gain(metric), status: screen(ends, [metric], investigations) };
    }
    status = screen(ends, metrics, investigations);
    return { status, reasons, count, seed, draws, results, targets };
  }
  if (mode === 'final') {
    const decisions = Object.values(results).map(r => r.decision);
    status = decisions.includes('missed') ? 'missed' : decisions.every(d => d === 'met') ? 'met' : 'inconclusive';
  }
  return { status, reasons, count, seed, draws, results };
}
