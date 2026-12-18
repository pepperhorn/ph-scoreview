import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkBusyArms, checkBusyCheckout } from './component-reuse-pins.mjs';

const base = 'a'.repeat(40), candidate = 'b'.repeat(40), other = 'c'.repeat(40);
const component = 'packages/pepperscore/src/components/PepperScore.tsx';
const styles = 'packages/pepperscore/src/styles.css';

test('busy requires the exact local tag, a separate candidate at HEAD and a clean checkout', () => {
  function git(...args) {
    if (args[0] === 'show-ref') {
      assert.deepEqual(args, ['show-ref', '--verify', '--hash', 'refs/tags/0036-t7-calibrated-base']);
      return other;
    }
    if (args[0] === 'rev-parse') {
      assert.deepEqual(args, ['rev-parse', '--verify', other + '^{commit}']);
      return base;
    }
    assert.deepEqual(args, ['status', '--porcelain']);
    return '';
  }
  checkBusyCheckout(git, 'busy', base, candidate, candidate);
  const missing = () => { throw new Error('missing tag'); };
  assert.throws(() => checkBusyCheckout(missing, 'busy', base, candidate, candidate), /missing tag/);
  assert.throws(() => checkBusyCheckout(git, 'busy', other, candidate, candidate), /base must match/);
  assert.throws(() => checkBusyCheckout(git, 'busy', base, candidate, other), /HEAD/);
  assert.throws(() => checkBusyCheckout(git, 'busy', base, base, base), /separate candidate/);
  const dirty = (...args) => args[0] === 'status' ? ' M file' : git(...args);
  assert.throws(() => checkBusyCheckout(dirty, 'busy', base, candidate, candidate), /dirty checkout/);
  assert.throws(() => checkBusyCheckout(missing, 'proof', base, candidate, candidate), /busy only/);
});

function reports() {
  const A = { revision: base, source: { files: { [component]: 'stock', [styles]: 'stock' } } };
  const B = { revision: candidate, source: { files: { [component]: 'minimal', [styles]: 'immediate' } } };
  const aa = { harness: { revision: base }, builds: { A, B: structuredClone(A) } };
  const screen = { harness: { revision: candidate }, builds: { A: structuredClone(A), B }, changed: [component, styles] };
  return { aa, screen };
}

test('A/A and keyed screen must name the pinned builds and their respective harness commits', () => {
  const { aa, screen } = reports();
  checkBusyArms(aa, screen, base, candidate);
  for (const entry of [aa.harness, aa.builds.A, aa.builds.B, screen.harness, screen.builds.A, screen.builds.B]) {
    const { revision } = entry;
    entry.revision = other;
    assert.throws(() => checkBusyArms(aa, screen, base, candidate));
    entry.revision = revision;
  }
});

test('a legacy worker screen or stale change list cannot stand in for a reveal screen', () => {
  const { aa, screen } = reports();
  screen.changed.pop();
  assert.throws(() => checkBusyArms(aa, screen, base, candidate));
  const runtime = 'packages/pepperscore/src/lib/verovio-runtime.ts';
  screen.changed = [runtime];
  screen.builds.B.source.files = { ...screen.builds.A.source.files, [runtime]: 'worker' };
  assert.throws(() => checkBusyArms(aa, screen, base, candidate), /exact reveal/);
});
