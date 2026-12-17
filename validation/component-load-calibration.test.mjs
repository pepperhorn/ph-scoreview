import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { calibrate, digest, sha } from './component-load-calibration.mjs';
import { songs } from './component-load-fixtures.mjs';

const titles = songs.slice(0, 4).map(song => song.title);
function matched() {
  const arms = [];
  for (let round = 0; round < 5; round++) {
    for (const path of ['cold', 'keyed', 'same']) {
      for (const label of round % 2 ? 'BA' : 'AB') {
        const trials = titles.map((_, i) => ({ device: 'desktop', path, song: titles[(i + round) % 4], end: 100 }));
        arms.push({ round, path, label, before: 0.25, after: 0.25, js: 'served', trials });
      }
    }
  }
  return { mode: 'aa', dirty: '', rebuilt: true, failures: [], arms,
    hashes: { harness: 'host', dist: 'library', bundle: 'bundle', servedJS: 'served' } };
}

test('archived sequential runs produce a false win and cannot calibrate a comparison', async () => {
  const archived = JSON.parse(await readFile(new URL('./component-load-baseline.json', import.meta.url)));
  const first = archived.first.summary['desktop-same'], repeat = archived.repeat.summary['desktop-same'];
  assert.ok(first.median / repeat.median < 0.5 && first.p95 < repeat.p95);
  assert.throws(() => calibrate(archived, titles), /interleaved/);
});

test('only complete matched rounds with a quiet, verified same build can calibrate', () => {
  assert.equal(calibrate(matched(), titles).status, 'calibrated');
  for (const change of [
    r => r.arms.pop(), r => r.arms.reverse(), r => r.arms[1].trials.pop(),
    r => r.arms[1].trials.reverse(), r => r.failures.push('failed'),
    r => r.arms[2].js = 'other', r => r.dirty = ' M reader.js',
    r => r.rebuilt = false, r => r.arms[3].after = 0.76,
    r => r.arms.filter(a => a.label === 'B').flatMap(a => a.trials).forEach(t => { t.end = 48; }),
    r => r.arms[1].trials.slice(0, 2).forEach(t => { t.end = 200; }),
  ]) {
    const report = matched();
    change(report);
    assert.equal(calibrate(report, titles).status, 'invalid', String(change));
  }
});

test('sorted file digests depend on paths and bytes', () => {
  const entries = [['a', sha('one')], ['b', sha('two')]];
  const hash = digest(entries);
  assert.equal(hash, digest(entries.reverse()));
  assert.notEqual(hash, digest([['a', sha('one')], ['b', sha('three')]]));
  assert.notEqual(hash, digest([['a', sha('one')], ['c', sha('two')]]));
});
