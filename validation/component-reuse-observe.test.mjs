import assert from 'node:assert/strict';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { observe } from './component-reuse-observe.mjs';

function fixture() {
  class Worker extends EventTarget {
    postMessage() {}
    reply(data) { this.dispatchEvent(new MessageEvent('message', { data })); }
    terminate() {}
  }
  const window = { Worker, AudioContext: class {}, inspectTrial: () => ({ subscriptions: 1 }) };
  runInNewContext('(' + observe.toString() + ')()', { ...window, window, queueMicrotask, setTimeout, clearTimeout });
  const worker = new window.Worker('verovio.worker.js');
  return { window, worker };
}

for (const kind of ['import', 'render']) {
  for (const disposition of ['immediate', 'late', 'completed']) {
    test(kind + ' replacement with ' + disposition + ' termination', async () => {
      const { window, worker } = fixture();
      window.startLarge = () => worker.postMessage({ kind, id: 42, revision: 5 });
      window.begin = () => {
        window.__pepperscoreVerovioChannels = 0;
        if (disposition === 'completed') worker.reply({ id: 42 });
        if (disposition === 'late') queueMicrotask(() => worker.terminate());
        else worker.terminate();
        new window.Worker('verovio.worker.js');
        window.__pepperscoreVerovioChannels = 1;
      };
      await window.replaceBusy({ kind, args: { timeout: 1000 } });
      const state = window.reuseState();
      assert.equal(state.interrupted.immediate, disposition === 'immediate');
      assert.equal(state.generation, 2);
      assert.equal(state.active, 1);
    });
  }
}

test('counts successful import and release replies and resets heap history on recycle', () => {
  const { window, worker } = fixture();
  worker.postMessage({ kind: 'import', id: 1, revision: 9 });
  assert.equal(window.reuseState().baselines, 0);
  worker.reply({ id: 1, heap: 100 });
  worker.postMessage({ kind: 'release', id: 2, revision: 9 });
  assert.equal(window.reuseState().baselines, 1);
  worker.reply({ id: 2, heap: 100 });
  assert.equal(window.reuseState().baselines, 0);
  assert.equal(window.reuseState().peak, 100);
  worker.terminate();
  new window.Worker('verovio.worker.js');
  assert.equal(window.reuseState().peak, 0);
});
