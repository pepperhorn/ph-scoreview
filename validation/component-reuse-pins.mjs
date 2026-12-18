import assert from 'node:assert/strict';
import { changedInputs, isRevealChange } from './component-pair-window.mjs';

const tag = 'refs/tags/0036-t7-calibrated-base';

export function checkBusyCheckout(git, mode, base, candidate, head) {
  assert.equal(mode, 'busy', 'T7 supports busy only, idle proof requires T2 worker reuse');
  const object = git('show-ref', '--verify', '--hash', tag);
  assert.equal(base, git('rev-parse', '--verify', object + '^{commit}'), 'base must match ' + tag);
  assert.equal(candidate, head, 'candidate must be HEAD');
  assert.notEqual(candidate, base, 'busy requires a separate candidate');
  assert.equal(git('status', '--porcelain'), '', 'dirty checkout');
}

export function checkBusyArms(aa, screen, base, candidate) {
  assert.equal(aa.harness.revision, base, 'A/A harness revision');
  assert.equal(aa.builds.A.revision, base, 'A/A base');
  assert.equal(aa.builds.B.revision, base, 'A/A comparison');
  assert.equal(screen.harness.revision, candidate, 'screen harness revision');
  assert.equal(screen.builds.A.revision, base, 'screen base');
  assert.equal(screen.builds.B.revision, candidate, 'screen candidate');
  const changed = changedInputs(screen.builds.A.source.files, screen.builds.B.source.files);
  assert.ok(isRevealChange(changed), 'busy requires the exact reveal treatment');
  assert.deepEqual(screen.changed, changed);
}
