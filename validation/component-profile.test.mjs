import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { profileArm, profileTrial } from './component-profile-analysis.mjs';

function fixture() {
  const trial = { song: 'Short', mount: 10, ready: 130, svg: 140, visible: 160,
    stable: 670, seek: 680, end: 700, component: 690 };
  const trace = {
    start: 0, ready: ['Short'], channels: 1, subscriptions: 1, active: 1, audio: 0, errors: [], marks: { ...trial },
    events: [[12, 1, 'send', 'configure'], [14, 2, 'send', 'text'], [38, 2, 'receive', 'done']],
    resources: [['verovio-module-hash.mjs', 16, 15], ['verovio-hash.mjs', 16, 10]],
    renderer: [{ kind: 'instantiate', at: 35 }, { kind: 'instantiated', at: 65 },
      { kind: 'loadData', at: 70, end: 76 }, { kind: 'getMEI', at: 76, end: 78 }],
    requests: [],
    transitions: [{ type: 'transitionend', property: 'transform', painting: false, at: 660, elapsed: 500 }],
  };
  for (const [kind, id, sent, end] of [['import', 1, 40, 80], ['probe', 2, 82, 100], ['render', 3, 103, 125]]) {
    trace.events.push([sent, 1, 'send', kind, id], [end, 1, 'receive', id]);
    trace.renderer.push({ kind: 'arrival', at: sent + 1, id }, { kind: 'step', at: sent + 2, id });
    trace.requests.push({ kind, id, worker: 1, revision: 1, channel: 1, view: { breakEvery: 2 },
      options: { breaks: 'encoded', pageWidth: 900 }, pages: [2], reply: { measures: 4, pages: [2] } });
  }
  return { trial, trace };
}

test('nested startup, conversion and queue costs stay separate from elapsed time', () => {
  const { trial, trace } = fixture();
  const stages = profileTrial(trace, trial, true);
  assert.equal(stages.xml, 24);
  assert.equal(stages.xmlOverlapThroughWasm, 24);
  assert.equal(stages.importOverlapThroughWasm, 25);
  assert.equal(stages.importRoundTrip, 40);
  assert.equal(stages.wasmInstantiate, 30);
  assert.equal(stages.conversion, 8);
  assert.equal(stages.probeMs, 18);
  assert.equal(stages.renderMs, 22);
  assert.equal(stages.queueMs, 3);
  assert.equal(stages.afterLayout, 15);
  assert.equal(stages.settling, 510);
  assert.equal(stages.transformEnds, 1);
  assert.equal(stages.fullProbeMatches, 1);
  trace.requests[2].options.pageWidth++;
  assert.equal(profileTrial(trace, trial, true).fullProbeMatches, 0);
});

test('matching measure counts and options can still load different MEI', () => {
  const { trial, trace } = fixture();
  trace.renderer.push({ kind: 'loadData', at: 86, end: 90, inputLength: 1234 },
    { kind: 'loadData', at: 107, end: 114, inputLength: 1240 });
  const stages = profileTrial(trace, trial, true);
  assert.equal(stages.fullProbeMatches, 1);
  assert.equal(stages.differentInputLengths, 1);
  assert.equal(stages.probeLoad, 4);
  assert.equal(stages.renderLoad, 7);
});

test('late attachment marks inner boundaries unavailable', () => {
  const { trial, trace } = fixture();
  trace.renderer = [];
  const stages = profileTrial(trace, trial, true);
  for (const key of ['conversion', 'queueMs', 'wasmInstantiate', 'importOverlapThroughWasm', 'differentInputLengths']) {
    assert.equal(stages[key], null);
  }
  assert.equal(stages.importRoundTrip, 40);
});

test('missing reply, absent layout, wrong song and worker leaks cannot score', () => {
  const { trial, trace } = fixture();
  const teardown = { active: 0, audio: 0, channels: 0 };
  const arm = () => profileArm('cold', [trial], [trace, { teardown }]);
  assert.equal(arm().length, 1);
  assert.throws(() => profileTrial(trace, { ...trial, song: 'Long' }, true));
  teardown.active++;
  assert.throws(arm, /leak/);
  trace.events.pop();
  assert.throws(arm, /reply/);
  trace.requests.pop();
  trace.events.pop();
  assert.throws(arm, /missing final layout/);
});

// Exercise the real ordering and absolute timestamps of two T1 trace sets.
// T1 did not record view/options, so supply synthetic layout metadata only.
test('cold processes and warm primers in the pinned historical traces', () => {
  const archive = JSON.parse(readFileSync(new URL('./component-load-r1.json', import.meta.url)));
  for (const run of [archive.one, archive.two]) for (const { path, phases, events, active, audio, channels } of run.traces) {
    const records = phases.map((phase, index) => {
      const slice = events.filter(([at]) => at >= phase.start && at < (phases[index + 1]?.start ?? Infinity));
      const requests = slice.filter(e => e[2] === 'send' && e[4] != null).map(([, worker, , kind, id]) =>
        ({ worker, kind, id, revision: index, view: { breakEvery: 2 }, options: { breaks: 'encoded' }, reply: {} }));
      return { ...phase, active: 1, audio: 0, requests, events: slice, renderer: [], transitions: [] };
    });
    records.push({ teardown: { active, audio, channels } });
    const [row] = profileArm(path, [{ song: 'Short', ...phases.at(-1).marks }], records);
    assert.equal(row.probes, 2);
    assert.equal(row.renders, 1);
    assert.equal(row.moduleFetch != null, path !== 'same');
  }
});
