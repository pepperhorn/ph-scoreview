import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';

export const paths = ['cold', 'keyed', 'same'];
export const rounds = 5;
export const songOrder = round => [0, 1, 2, 3].map(i => (round + i) % 4);
export function* legacySchedule(mode) {
  for (const device of ['desktop', 'phone']) {
    const count = device === 'desktop' && mode === 'baseline' ? rounds : 1;
    for (let round = 0; round < count; round++) {
      for (const path of paths) yield { device, round, path, order: songOrder(round) };
    }
  }
}
export const sha = bytes => createHash('sha256').update(bytes).digest('hex');
export const digest = entries => sha(JSON.stringify([...entries].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)));

export async function sourceHashes(paired = false) {
  const dist = 'packages/pepperscore/dist';
  const paths = (await readdir('validation')).filter(name =>
    /^component-load.*\.(m?js|html)$/.test(name) || (paired && /^component-pair.*\.mjs$/.test(name)));
  const hashFiles = async (dir, names) => Promise.all(names.map(async name => [name, sha(await readFile(dir + '/' + name))]));
  const files = await readdir(dist, { recursive: true, withFileTypes: true });
  const built = files.filter(file => file.isFile()).map(file => relative(dist, join(file.parentPath, file.name)));
  return { harness: digest(await hashFiles('validation', paths)), dist: digest(await hashFiles(dist, built)) };
}

export function summary(trials, key = 'end') {
  const times = trials.map(t => t[key]).sort((a, b) => a - b);
  const n = times.length;
  if (!n) return;
  return { n, median: (times[Math.floor((n - 1) / 2)] + times[Math.floor(n / 2)]) / 2, p95: times[Math.ceil(n * 0.95) - 1] };
}

// Diagnostic A/A only. A candidate needs the separate T5 comparison protocol.
export function calibrate(report, titles) {
  if (report.mode !== 'aa' || !report.arms || !report.hashes?.bundle || !report.hashes.dist || !report.hashes.harness) {
    throw new Error('requires interleaved A/A with provenance');
  }
  const reasons = new Set();
  if (report.dirty !== '' || report.rebuilt !== true) reasons.add('unverified build');
  if (report.failures.length || report.arms.length !== rounds * paths.length * 2) reasons.add('incomplete or failed trials');
  const ratios = {};
  for (const [p, path] of paths.entries()) {
    const groups = { A: [], B: [] };
    for (let round = 0; round < rounds; round++) {
      const order = round % 2 ? 'BA' : 'AB';
      const expected = titles.map((_, i) => titles[(round + i) % titles.length]);
      for (let i = 0; i < 2; i++) {
        const arm = report.arms[(round * paths.length + p) * 2 + i];
        if (!arm || arm.label !== order[i] || arm.round !== round || arm.path !== path ||
            arm.trials.length !== expected.length || arm.trials.some((row, j) =>
              row.device !== 'desktop' || row.path !== path || row.song !== expected[j] || !Number.isFinite(row.end) || row.end <= 0)) {
          reasons.add('unmatched trials');
          continue;
        }
        if (arm.js !== report.hashes.servedJS || !arm.js) reasons.add('served JS mismatch');
        if (![arm.before, arm.after].every(value => Number.isFinite(value) && value >= 0 && value <= 0.75)) reasons.add('load above ceiling');
        groups[arm.label].push(...arm.trials);
      }
    }
    const a = summary(groups.A), b = summary(groups.B);
    if (a?.n !== rounds * titles.length || b?.n !== rounds * titles.length) continue;
    const median = b.median / a.median, p95 = b.p95 / a.p95;
    ratios[path] = { a, b, median, p95 };
    if ([median, p95].some(r => r < 0.9 || r > 1.1)) reasons.add(path + ' A/A drift');
  }
  return { status: reasons.size ? 'invalid' : 'calibrated', reasons: [...reasons], ratios };
}
