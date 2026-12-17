# Plan 0036 — Component load measurement and optimisation

- [Spec](../specs/0036-component-load.md) · **Base** main be623b34c9e15a7d02fa0966e394492ef8528411
- **Whole item** npm run check && npm run build && npm run test:manifest && npm run test:validation, dedicated benchmark and base/candidate comparison.

## Approach

Stage one owns a standalone validation harness only. Exercise the built library via a production React host with local assets and Playwright Chromium. No application edits or internal performance flags. The existing validation/performance.mjs covers musical performance. Keep load testing separate. The production tasks below consume the independently reviewed benchmark. No production edit is authorised by the measurement task.

At base, PepperScore.tsx:499–504 opens a channel and warms Verovio. verovio-runtime.ts:236–240 stops the shared worker on final close, covered by verovio-warmup.test.ts:60–67. import.ts uses a separate per-import worker. Distinguish both. The bundled Verovio module is about 7 MiB uncompressed. Compare cold fetch, evaluation and WASM startup against import, engraving and reveal. CSS opacity and transform may finish after onReady. Do not assume a bottleneck. Record unavailable breakdowns explicitly.

## Verification risks

Before choosing a fix, prove the harness rejects a stale score and an unresponsive seek even with a fast onReady. Observe worker construction and termination without altering scheduling and compare uninstrumented timings. Sample cold start with a fresh Chromium process per trial and no shared browser profile. Warm changes use the same document after a real initial mount. Isolate keyed from in-place changes. Record cache conditions, server compression, build and browser versions, CPU/load, settings, viewport, fixture hashes, trial order and timeouts. No parallel performance runs. Capture at least 20 valid desktop samples per path balanced over fixtures, plus a phone smoke for each path. Keep failures in the report. For final claims repeat on phone and compare alternating matched runs with per-fixture distributions. T1 owns the negative controls and baseline before any optimisation. The later implementation owner must reproduce both controls and compare identical harness revisions.

## Tasks

### T1 — Reproducible baseline and critical path

- **Kind** perf · **Risk** low (isolated validation only) · **Depends on** none
- **Owns** validation/component-load* and validation/fixtures/component-load/** plus own dispatch and return handoffs. No existing production, package script or workflow files. No overlapping ownership with 0034.
- **Acceptance** AC1 and baseline halves of AC2–AC5. Publish commands, summary, stage timing evidence and bounded sample data with the handoff. Identify plausible changes and estimated reachable savings by path, including evidence against them. No benchmark-only speedup claims.
- **Verify** npm ci, npm run build, node validation/component-load.mjs, npm run test:clock-embed and npm run test:playback-follow. Document negative-control commands separately. Run whole-item validation before PR handback. Record load-sensitive failures without changing thresholds.

## Evidence and comparison protocol

[Benchmark PR #104](https://github.com/pepperhorn/ph-scoreview/pull/104) at 74f998a2f81201e72f8acd7bb3e6c27de23504d8 changes validation and docs only. In 144 passing samples, first/repeat desktop end medians (ms) were cold 1718/2087, keyed 1330/1902 and same 464/951. The keyed Short trace closed a worker at 10 ms and configured a replacement at 11 ms. Local transfer alone cost tens of ms. Module import and factory replay took 300–347 ms. Cold Short two-probe totals were 133 and 284 ms. The visible-to-stable median was roughly 517 ms cold and keyed. These overlapping costs cannot be summed. Shared load varied and these initial observations are not the acceptance comparator.

After independent T1 approval, pin the reviewed harness by SHA in dispatch. Use git archive of its validation/component-load* paths as local uncommitted test inputs on both base and candidate if T1 remains unmerged. Do not push copied files. Keep the end clock, click, visibility, transition checks, negative controls and timeouts identical. Stage T2 and T3 sequentially on a single production branch via the same implementer and separate commits, preserving unmerged work. No prerequisite merge. If the implementer changes, use a prepared isolated checkout with the reviewed predecessor SHA as starting point. Never build on an unreviewed implementation. Use the current ledger for assignment.

### T2 — Reuse a healthy engraving worker within a keyed replacement

- **Kind** perf · **Risk** high · **Depends on** T1 benchmark review and independent approval of this revised plan.
- **Owns** packages/pepperscore/src/lib/verovio-runtime.ts and verovio-warmup.test.ts, validation/component-reuse* and task handoffs. No change to import workers or 0034 files.
- **Acceptance** AC3–AC4 and keyed portion of AC2/AC5. Close the old channel synchronously. Supersede its pending work and prevent queued or late replies reviving it. Test a single microtask final-close check guarded by worker identity and generation. Only allow reuse if a replacement opens in the same turn, URLs match and the worker is healthy. No timer pool. After a genuine unmount require zero channels and termination by the checkpoint. A stale close must never terminate a newer worker. Keep existing synchronous channel-count assertions, assert physical termination after the checkpoint and no orphaned promises or retained unowned baselines. If a replacement cannot be distinguished safely, preserve immediate disposal and report the measured limit.
- **Verify** npm run test -w pepperscore -- --run src/lib/verovio-warmup.test.ts, npm run test:embed, npm run test:clock-embed, npm run test:large and whole-item checks. Run the pinned benchmark smoke, trace, lifecycle and both controls. Require base worker churn and candidate reuse on a real keyed replacement plus final teardown. Include StrictMode, last close during import, multiple live readers, rapid A/B/C, crash/retry, custom URL changes, wrong-base warmup, stale replies, memory recycling and unsubscribe checks. Record keyed median/p95 against a matched base and check cold and same-instance regressions. A measurable partial improvement can proceed to T3 with an explicit gap report.

### T3 — Reduce cold and in-place rendering work

- **Kind** perf · **Risk** high · **Depends on** T2 independent review and coordinated file ownership with 0034.
- **Owns** packages/pepperscore/src/lib/{verovio.worker,render}.ts, lib tests adjacent to those files, validation/component-render* and own handoffs. Reserve these files before dispatch. If 0034 still owns either path defer that edit until the overlap is resolved. No component, import, CSS, external dependencies, upstream Verovio asset or public API edits.
- **Acceptance** AC2–AC5. Profile module/factory, worker queue, conversion, probe and final render separately. Test eliminating duplicate conversion or layout for the identical revision, options, view, scale and system only. Test skipping a natural-width pass only when a safe overflow bound proves equivalent output. Preserve fallback for wrapping, custom options and uncertain inputs. Scope reuse to a worker generation with bounded retention and invalidation on source, options, failure or disposal. Preserve replaceable Verovio assets, isolated readers, spelling, ties, TAB, repeat labels, fonts, cursor/hit regions and default reveal. Keep only changes supported by measured improvement. Report dead ends and residual costs. No synthetic timing offsets, placeholder measures or reduced-motion substitution.
- **Verify** whole-item checks plus npm run test:layout, npm run test:chunks, npm run test:clock-embed, npm run test:harmony, npm run test:pack. Compare candidate and base rendered measure breaks, glyphs, annotations and hit regions on all fixtures, widths around wrap thresholds and disabled defaults. Negative control forces incompatible layout reuse and must fail parity. Exercise rapid switching, stale request and recovery cases. Rerun T2 lifecycle proof.

### T4 — Matched comparison and regression decision

- **Kind** perf · **Risk** low · **Depends on** reviewed T3 outcome. **Owns** validation/component-compare* and own handoffs only.
- **Acceptance** AC1–AC5 on the combined candidate. Use identical reviewed T1 harness on be623b3 and candidate. Alternate AB and BA rounds on a quiet host, minimum five rounds of four fixtures per device per path per revision. Include all failures. Preserve a fresh process per cold sample. For phone repeat the phone sequence to reach the sample count. Record raw data, version hashes, load, pairing order, per-fixture and path median/p95 for both clocks and uncertainty by resampling whole paired rounds. Require at least 50% lower median and no p95 regression separately for cold, keyed and in-place on each device. Report small-sample p95 uncertainty.
- **Verify** run both T1 controls on both revisions, lifecycle/trace outside uninstrumented runs, whole-item checks and cross-browser reader regressions. Verify analysis rejects identical baseline as a target win and fails a deliberately slower p95. If a path falls short, identify the remaining stage and propose the next measured experiment for plan review. Changes to the motion design or API need explicit approval first.

## Merge order and risks

T1 evidence → T2 → T3 → T4. Independent review of every implementation head. No merge, release or deployment authorised. Preserve S48. The external host may change keys or preloads, so keep its timings separate. Correct first interaction and bounded teardown take priority over a numerical claim. Never run comparison arms concurrently.
