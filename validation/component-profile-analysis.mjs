import assert from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';
import { paths, rounds, summary } from './component-load-calibration.mjs';
import { songs } from './component-load-fixtures.mjs';
import { bootstrap, devices, draws, seed } from './component-pair-stats.mjs';
import { verifiedPairs } from './component-pair-window.mjs';

function one(rows, name) {
  assert.equal(rows.length, 1, 'missing or duplicate ' + name);
  return rows[0];
}

const span = (from, to) => {
  // Worker and page timestamps are independently rounded.
  assert.ok(Number.isFinite(from) && Number.isFinite(to) && to >= from - 0.25, 'invalid trace interval');
  return Math.max(0, to - from);
};
const overlap = (a, b, c, d) => Math.max(0, Math.min(b, d) - Math.max(a, c));

// A missing inner boundary means unavailable, never a zero-cost operation.
// All outer round trips must be present, including the separate XML parser.
export function profileTrial(trace, trial, fresh) {
  const { start, events, renderer, requests, marks, transitions } = trace;
  assert.deepEqual(trace.ready, [trial.song]);
  assert.deepEqual(trace.errors, []);
  assert.deepEqual([trace.channels, trace.subscriptions, trace.active, trace.audio], [1, 1, 1, 0]);
  for (const key of ['mount', 'ready', 'svg', 'visible', 'stable', 'seek', 'end', 'component']) {
    assert.equal(marks[key], trial[key], 'mismatched ' + key);
  }
  const select = (action, value) => events.filter(e => e[2] === action && e[3] === value);
  const [text, parser] = one(select('send', 'text'), 'text');
  const [done, sender] = one(select('receive', 'done'), 'done');
  assert.equal(parser, sender);
  const configure = select('send', 'configure');
  assert.equal(configure.length, Number(fresh), 'unexpected worker lifetime');
  const byKind = kind => requests.filter(r => r.kind === kind);
  const source = one(byKind('import'), 'import');
  const probes = byKind('probe'), renders = byKind('render');
  const { measures } = songs.find(s => s.title === trial.song);
  assert.ok(probes.length, 'no first-system probe');
  const last = probes.at(-1);
  if (last.options.breaks === 'encoded' && last.view.breakEvery < measures) {
    assert.ok(renders.at(-1)?.id > last.id, 'missing final layout');
  }
  assert.equal(requests.length, events.filter(e => e[2] === 'send' && e[4] != null).length);
  assert.equal(new Set(requests.map(r => r.id)).size, requests.length);
  const stages = { mount: marks.mount, ready: marks.ready, svg: marks.svg, stable: marks.stable,
    xml: span(text, done), probes: probes.length, renders: renders.length,
    probeMs: 0, renderMs: 0, queueMs: 0, identicalProbes: 0, fullProbeMatches: 0 };
  const boundary = (kind, id) => renderer.find(e => e.kind === kind && e.id === id)?.at;
  const intervals = new Map();
  for (const r of requests) {
    assert.ok(r.worker === source.worker && r.reply && !r.reply.error, 'failed request');
    const [sent] = one(select('send', r.kind).filter(e => e[4] === r.id && e[1] === r.worker), 'send');
    const [received] = one(select('receive', r.id).filter(e => e[1] === r.worker), 'reply');
    const duration = span(sent, received);
    const calls = renderer.filter(e => e.at >= sent - 0.25 && e.end <= received + 0.25);
    intervals.set(r, { sent, received, calls });
    if (r.kind === 'release') continue;
    assert.equal(r.revision, source.revision);
    const arrival = boundary('arrival', r.id), step = boundary('step', r.id);
    if (arrival == null || step == null) stages.queueMs = null;
    else if (stages.queueMs != null) stages.queueMs += span(arrival, step);
    if (r.kind === 'import') stages.importRoundTrip = duration;
    else {
      assert.ok(['probe', 'render'].includes(r.kind));
      stages[r.kind + 'Ms'] += duration;
      if (r.kind === 'render') assert.deepEqual(r.reply.pages, r.pages);
    }
  }

  const { sent, received, calls } = intervals.get(source);
  span(done, sent);
  let previous = received;
  const sameLayout = (a, b) => a.channel === b.channel && isDeepStrictEqual(a.view, b.view) &&
    isDeepStrictEqual(a.options, b.options);
  for (const r of requests.filter(r => ['probe', 'render'].includes(r.kind))) {
    const interval = intervals.get(r);
    span(previous, interval.sent);
    previous = interval.received;
    if (r.kind === 'probe') {
      if (probes.slice(0, probes.indexOf(r)).some(p => p.measures === r.measures && sameLayout(p, r))) {
        stages.identicalProbes++;
      }
    } else {
      const prior = probes.findLast(p => intervals.get(p).received <= interval.sent);
      if (prior?.reply.measures === measures && sameLayout(prior, r)) {
        stages.fullProbeMatches++;
      }
    }
  }
  // A bounded probe can omit trailing MEI even when it covers all measures.
  // Different lengths rule out identical inputs. Equal lengths prove nothing.
  const inputLength = r => intervals.get(r)?.calls.find(e => e.kind === 'loadData')?.inputLength;
  const probeLength = inputLength(last), renderLength = inputLength(renders.at(-1));
  stages.differentInputLengths = probeLength == null || renderLength == null ? null : Number(probeLength !== renderLength);
  const methodMs = (group, method) => {
    const matches = group.flatMap(r => intervals.get(r).calls.filter(e => e.kind === method));
    return matches.length ? matches.reduce((ms, call) => ms + span(call.at, call.end), 0) : null;
  };
  stages.probeLoad = methodMs(probes, 'loadData');
  stages.probeSvg = methodMs(probes, 'renderToSVG');
  stages.renderLoad = methodMs(renders, 'loadData');
  stages.renderSvg = methodMs(renders, 'renderToSVG');
  stages.afterLayout = span(previous, start + marks.svg);
  stages.svgToVisible = marks.visible - marks.svg;
  stages.settling = marks.stable - marks.visible;
  stages.interaction = marks.end - marks.stable;
  stages.transformEnds = transitions.filter(t => t.type === 'transitionend' && t.property === 'transform' &&
    !t.painting && t.elapsed >= 490 && t.at >= start && t.at <= start + marks.stable).length;
  stages.fadeCancels = transitions.filter(t => t.type === 'transitioncancel' && t.property === 'opacity').length;

  // XML source parsing overlaps renderer startup. The import round trip can
  // itself wait on startup. Keep nested spans separate from elapsed times.
  const load = calls.find(e => e.kind === 'loadData');
  const mei = calls.find(e => e.kind === 'getMEI');
  stages.conversion = load && mei ? span(load.at, mei.end) : null;
  if (fresh) {
    const [[configured, worker]] = configure;
    assert.equal(worker, source.worker);
    const module = one(trace.resources.filter(([name]) => name.startsWith('verovio-module-')), 'module');
    const toolkit = one(trace.resources.filter(([name]) => /^verovio-(?!module-).*\.mjs$/.test(name)), 'toolkit');
    const endFetch = Math.max(module[1] + module[2], toolkit[1] + toolkit[2]);
    stages.moduleFetch = span(module[1], module[1] + module[2]);
    stages.setupToFetchEnd = span(configured, endFetch);
    const begin = boundary('instantiate'), end = boundary('instantiated');
    stages.fetchEndToInstantiate = begin == null ? null : span(endFetch, begin);
    stages.wasmInstantiate = begin == null || end == null ? null : span(begin, end);
    stages.xmlOverlapThroughWasm = end == null ? null : overlap(text, done, configured, end);
    stages.importOverlapThroughWasm = end == null ? null : overlap(sent, received, configured, end);
  }
  return stages;
}

export function profileArm(path, trials, records) {
  const expected = path === 'cold' ? trials : [{ song: 'Primer', ...records[0]?.marks }, ...trials];
  const rows = [];
  let i = 0;
  for (const trial of expected) {
    const trace = records[i++];
    const stages = profileTrial(trace, trial, path !== 'same' || trial.song === 'Primer');
    if (trial.song !== 'Primer') rows.push(stages);
    if (path === 'cold' || trial === expected.at(-1)) {
      const { active, channels, audio } = records[i++].teardown;
      assert.deepEqual([active, channels, audio], [0, 0, 0], 'leak after dispose');
    }
  }
  assert.equal(i, records.length);
  return rows;
}

function analyseGroup(pairs) {
  const traces = pairs.flatMap(pair => pair.B);
  const stages = {};
  for (const key of Object.keys(traces[0].stages)) {
    const values = traces.map(row => row.stages).filter(row => Number.isFinite(row[key]));
    stages[key] = { unavailable: traces.length - values.length, positive: values.filter(row => row[key] > 0).length,
      ...summary(values, key) };
  }
  return { stages, visible: bootstrap(pairs, 'visible'), end: bootstrap(pairs), component: bootstrap(pairs, 'component') };
}

export function analyseProfile(report) {
  assert.equal(report.mode, 'profile');
  assert.deepEqual(report.builds.A, report.builds.B);
  const pairs = verifiedPairs(report);
  const groups = {};
  let index = 0;
  for (let round = 0; round < rounds; round++) for (const device of devices) for (const path of paths) {
    const pair = pairs[index++];
    assert.deepEqual([pair.round, pair.device, pair.path], [round, device, path]);
    const arms = Object.fromEntries(pair.arms.map(arm => [arm.label, arm.trials]));
    for (const attempt of report.pairs[index - 1].attempts) {
      const arm = attempt.arms.find(a => a.label === 'B');
      const stages = profileArm(path, arm.trials, arm.traces);
      arm.trials.forEach((row, i) => { row.stages = stages[i]; });
    }
    (groups[device + '-' + path] ??= []).push(arms);
  }
  assert.equal(pairs.length, index);
  const results = {};
  for (const [key, rows] of Object.entries(groups)) {
    const fixtures = {};
    for (const { title } of songs.slice(0, 4)) {
      fixtures[title] = analyseGroup(rows.map(({ A, B }) => ({
        A: A.filter(row => row.song === title), B: B.filter(row => row.song === title),
      })));
    }
    results[key] = { ...analyseGroup(rows), fixtures };
  }
  return {
    status: 'diagnostic', seed, draws, results,
    limits: [
      'B/A estimates the instrumentation effect on stock. Stages overlap and cannot be added.',
      'Production factory boundaries are unavailable. wasmInstantiate covers only the WASM call. Use pinned trace replay separately.',
      'Conversion covers loadData through getMEI. Missing inner boundaries are null. A probe may supply the only system.',
      'visible is a DOM observation. Physical presentation time is unavailable. Stable geometry, seek, cursor and pixels are checked separately.',
    ],
  };
}
