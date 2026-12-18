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

[Benchmark PR #104](https://github.com/pepperhorn/ph-scoreview/pull/104) at 74f998a2f81201e72f8acd7bb3e6c27de23504d8 changes validation and docs only. The original visibility guard admitted obscured notation. Treat these 144 samples as diagnostic only pending corrected controls. The repeated module fetch was temporary-profile specific. A persistent profile reused its cache even though worker startup repeated. In the original samples, first/repeat desktop end medians (ms) were cold 1718/2087, keyed 1330/1902 and same 464/951. The keyed Short trace closed a worker at 10 ms and configured a replacement at 11 ms. Local transfer alone cost tens of ms. Module import and factory replay took 300–347 ms. Cold Short two-probe totals were 133 and 284 ms. The visible-to-stable median was roughly 517 ms cold and keyed. These overlapping costs cannot be summed. Shared load varied and these initial observations are not the acceptance comparator.

### Feasibility budget

Desktop medians in ms, first / repeat. Subtract the observed post-visible interval from half the total for an indicative budget. Medians need not add and the interval depends on transition state.

| Path | Half total | After visible | Available before visible | Current visible |
|---|---:|---:|---:|---:|
| Cold | 859 / 1044 | 550 / 556 | 309 / 487 | 1177 / 1554 |
| Keyed | 665 / 951 | 550 / 549 | 115 / 402 | 797 / 1343 |
| In place | 232 / 475 | 285 / 550 | −53 / −75 | 188 / 389 |

Cold import plus factory replay alone cost 299 / 347 ms. No identified cold change covers the gap. Keyed reuse might reach 740 / 940 ms, an estimate only. In-place visibility by about 150 ms sometimes settles within another 79–166 ms. After about 255 ms it often takes another 500 ms (styles.css:64–66, scale reset after fade-out). A natural-width shortcut applies only to Short because render.ts:471–472 caps fullLine at eight. Do not extrapolate that saving to all songs.

### Review and comparison rules

Run T1 → T5 tooling → T2 → T6 profiling → conditional T3 → T4. Every task owns its handoffs and a separate orch/0036-tN-<slug> branch. For this no-merge assignment use reviewed unmerged dependencies as an explicit stacking exception. Start each at the preceding independently approved SHA with green checks, target its branch for a draft PR and review only base..head. Record both full SHAs, dispatch docs commit from main (read using git show), reviewed plan blob and exact harness provenance in each handoff. A moved dependency requires reconciliation and fresh review. T4 starts on reviewed T3 or last accepted predecessor if skipped. Drop rejected production deltas before advancing. No merge authority. For AC2 verify production inputs equal be623b34c9e15a7d02fa0966e394492ef8528411 plus only accepted 0036 changes. If main changes, separately replay those changes on current main against that main for integration regression proof in scratch space. Never mix arms.

For each comparison use the same reviewed T5 harness including T1 fixes. Archive only harness and fixtures from its pinned SHA into clean scratch copies of both trees. Record archive SHA256, sorted path/content hashes, source and build inputs, served bundle hashes and commands. Fail on unexplained differences. No untracked helpers. Preserve clocks, visibility, transitions, clicks, fonts, timeouts and controls.

Alternate AB/BA by paired round, same rotated four fixtures per arm, path and device. Fresh process per cold sample. No concurrent benchmarks. The lead reserves a serial benchmark window in the ledger and schedules no other local agent runs during it. Before each pair wait for one-minute load per available CPU ≤0.75 without spending retries. If no quiet window within 15 minutes, retain diagnostics and return for rescheduling. Record one-minute load divided by available logical CPUs before and after each arm. Above 0.75 invalidate the entire pair, retain raw data and retry at most twice per pair then report inconclusive. Never discard correctness failures. Use 10,000 seeded paired whole-round bootstrap draws, percentile 95% intervals on candidate/base median and nearest-rank p95 ratios. Minimum ten valid paired rounds per device/path for T4. Met requires upper bounds ≤0.50 and ≤1 respectively, missed if either lower bound exceeds its limit, otherwise inconclusive. Publish point estimates too. Any correctness failure blocks acceptance.

For T2 and T3 screen five paired desktop rounds per path against the immediate predecessor plus phone smoke. Require target-stage median ratio ≤0.95 with interval upper bound below 1. For end times on every desktop path including busy replacement, reject a confirmed regression (median or p95 ratio interval lower bound >1). Otherwise require median non-inferiority (upper bound ≤1.10, screening tolerance only). A p95 interval spanning 1 stays inconclusive until T4. Extend ambiguous median results or unclear target gains once to ten rounds, then defer if unresolved. Investigate phone slowdowns with matched rounds under the same rule. Never reject on a worse point estimate alone. T4 limits are unchanged.

### T5 — Pairable benchmark runner

- **Kind** perf · **Risk** low · **Depends on** reviewed T1 and plan approval.
- **Owns** validation/component-load*, validation/fixtures/component-load/** and validation/component-pair* only.
- **Acceptance** consume T1 corrections (build identity, interleaved same-build control and cold and visibility guards). Complete single-round index and device selection, rotation on both devices, paired ordering, load rejection, served-asset verification and statistical analysis above without duplicating T1 tooling. Keep original benchmark semantics and archived baseline intact.
- **Verify** whole-item checks, both controls, reproduce original trial ordering in legacy mode, rotate desktop and phone, simulate overload and retries. Show identical arms neither win nor count as a regression, a noisy null crossing 1 remains uncertain, and a deliberately slow tail fails. Require interleaved A/A calibration before candidate comparisons. A false win or confirmed sham regression invalidates the window. Check a changed asset alters the digest.

### T2 — Reuse an idle engraving worker on direct keyed replacement

- **Kind** perf · **Risk** high · **Depends on** reviewed T5 and [0034 ownership window](0034-timed-harmony.md).
- **Owns** packages/pepperscore/src/lib/{verovio-runtime.ts,verovio-warmup.test.ts} and validation/component-reuse* only.
- **Acceptance** On last close remove channel and subscriptions synchronously. Terminate immediately for pending requests, active imports or layout (including cancelled work still running), errors or heap at/above RECYCLE_BEFORE_IMPORT_BYTES. Warm-up alone may continue. Establish idleness before deleting pending entries. If uncertain terminate. Only an idle candidate can survive to a generation-guarded microtask which tears it down if still unclaimed. No timer pool. PepperScore.tsx:495 sets URL before :499 opens and :504 warms. Decide takeover synchronously in openVerovioChannel before warming, requiring matching resolved files and healthy generation, otherwise dispose immediately. Guard both messages and errors by worker identity and generation. Preserve bounded BASELINE_LIMIT=2 and existing invalidation. Preserve other live readers. Bound keyed retention of worker latestTickets by recycling on idle final close after at most 32 direct takeovers per generation. Never evict an active reader.
- **Verify** npm run test -w pepperscore -- --run src/lib/verovio-warmup.test.ts, npm run test:embed, npm run test:clock-embed, npm run test:large and whole-item checks. Run pinned controls, lifecycle, traces and screening targeting keyed end time. Show base churn, direct replacement reuse, empty-frame termination, final zero workers and subscriptions. Replace during large import and layout separately, require immediate termination as a hard assertion and apply the same paired screening rule to replacement times. Run at least 100 direct keyed swaps with distinct documents, recording page heap after GC at equal checkpoints, WASM peak, retained baseline count and generation changes. Require bounded baselines, no continuing retained growth across recycle cycles and zero workers after final unmount. Include StrictMode, rapid A/B/C, simultaneous readers, custom URL before warmup, crash/retry, stale replies and errors, memory recycling and pending promise cleanup.

### T6 — Profile before changing rendering

- **Kind** perf · **Risk** low · **Depends on** T2 disposition. **Owns** validation/component-profile* only.
- **Acceptance** Measure module/factory, queue, conversion, probe, final layout, visible and settled times per path. Identify redundant critical-path work, frequency and conservative reachable saving. Require a plausible ≥5% pre-visible reduction on the targeted path across fixtures before T3. Otherwise skip it and report the residual gap.
- **Verify** whole-item checks and pinned traces alongside five uninstrumented matched rounds. Document unavailable stages, instrumentation overhead and counterevidence. Specify the exact proposed T3 mechanism, affected files, cache keys, lifetime, invalidation and recovery. Any change to worker lifetime, queueing, concurrency or retained state requires a plan amendment and fresh independent approval before T3, even within reserved files.

**Human decision before T3.** Present T2 results and profile. Keep reveal and report partial progress, authorise a shorter reveal, or explicitly revise the metric. Pending decision preserve the current endpoint and motion. A motion or metric change needs a revised spec, owned files and fresh plan review before implementation. Keep reduced motion and correct settled interaction. Never silently move AC2.

### Decision and scope amendment — 2026-12-18

T2 deferred. T6 R2 (30 matched pairs) found no identical repeated probe or defensible 5% pre-visible saving. Skip the render shortcut. All 80 observed cold and keyed cases completed the 500 ms scale transition. Desktop stock cold visibility alone took 809 ms median against a 671 ms half-time budget. The human approved only a minimal-reader immediate reveal experiment. No metric, threshold, worker, scheduling, cache or public API changes. Preserve all timing and correctness gates above. No shipping or merge.

For this experiment only use local commits in dedicated T3 worktrees after fresh plan review. Order T6 → T7 measurement tooling → T3 experiment → T4 offline reporting. Require S55-corrected #108 with fresh review and green checks first. Pin that exact SHA and verify profiler and production inputs unchanged from 6ff00d9 and stock T5 30d8008 respectively. S55 affects only scripts/pack-smoke.mjs outside measured inputs. Each downstream task starts from the previous independently reviewed local commit. Use local git objects in the shared repository, never publish experiment branches, never merge. Replace stacked PR gates for these local-only steps with independent cross-vendor SHA review and local whole-item verification. Keep local orch/0036-tN-<slug> refs until T4 evidence is archived. Record their exact SHAs in the ledger and handoffs instead of PR URLs. Before T7 require git diff --name-only 6ff00d9 <corrected-T6> to list only scripts/pack-smoke.mjs. If replay on current main conflicts, stop and report. A hand-resolved version cannot substitute for the measured treatment. No concurrent 0034 edits or timings. The lead reserves isolated windows and handles rescheduling.

### T7 — Permit the exact experiment inputs

- **Kind** perf · **Risk** low · **Depends on** corrected T6 head above. **Owns** validation/component-pair-window.mjs, validation/component-pair.test.mjs and validation/component-reuse* only.
- **Acceptance** Add one exact allowed change set to changedInputs, consisting of packages/pepperscore/src/components/PepperScore.tsx and packages/pepperscore/src/styles.css together. Reject partial, extra and mixed worker changes. Existing allowed comparisons stay valid. For the independent busy guard, copy only validation/component-reuse* from local 350fa77a009f8113c192cb92065578c8b43967b1. Adapt its busy-mode base pin from 30d8008 to the immutable reviewed T7 commit via a local tag set by the lead after review. Require its SHA to match the recorded calibration base. Test wrong-base refusal. Retain candidate HEAD, clean tree, asset, hash and termination assertions. Run busy mode only, never the separate idle proof that expects worker reuse. No other runner edits. Use this reviewed harness unchanged in both arms.
- **Verify** Whole-item checks, allowance and refusal tests, all existing controls including opacity, cover, stale and preload cases. Run fresh ten-round A/A on the stock inputs with the new harness after independent review. Archive hashes, environment, failures and all attempts. No reuse of earlier calibration. Only advance on calibrated result.

### T3 — Immediate minimal-reader reveal experiment

- **Kind** perf · **Risk** high · **Depends on** reviewed T7 with calibrated run. **Owns** packages/pepperscore/src/components/PepperScore.tsx, packages/pepperscore/src/styles.css and validation/component-reveal* only. No changes to the 0034 branch. Replay separately on current main in scratch for integration proof.
- **Acceptance** Add a private conditional class on score-content when resolved preset is minimal. Disable its scale and transition in both painting and revealed states. Keep painting opacity zero, loaded guards, input handling, overlays and all other animation intact. Scope to that element, including nested mixed readers. Do not use a timer, skip a readiness check, adjust a benchmark clock or touch worker lifetime. Restore base by discarding the local treatment commit.
- **Verify** Whole-item checks plus layout, chunks, clock-embed, harmony, pack, TAB, PDF and playback-follow. Prove old zoom on base and absence in minimal candidate using computed transforms and animation events. Test full and none unchanged, reduced motion, controls overrides, native and external, multiple readers, cold, keyed and same-instance, invalid input, rapid navigation and interrupted loads. Check no flash of stale or unpainted systems, clipping, font shift, cursor drift, missing click, stale audio or printing change. Repeat all negative controls on both arms.
- **Interaction checks** Exercise minimal controls.zoom with inline preview scaling and reset. Do not override inline transforms or use !important. Exercise mode, font, transposition and zoom changes. Measure and report the blank interval from immediate opacity zero during the existing 260 ms settings delay. Leave the timer unchanged. Check portrait system paging immediately after reveal. Run Firefox and WebKit reader checks locally.
- **Arms** Record the full reviewed T7 SHA (stock A) and reviewed T3 SHA (candidate B). Use those same immutable arms throughout. Use the unchanged keyed screen and the separate busy command from B against the T7 calibration and keyed screen report. Run only in reserved windows.
- **Screen** Keyed replacement is the primary end-time gain target (median ratio ≤0.95 and upper bound below 1). Cold and same-instance are non-inferiority guards at screening, also report their gains. All desktop paths including busy import and busy render replacement require the original median bound and regression checks. Apply phone investigations unchanged. All three primary paths still require the full AC2 target at final. No visibility-stage claim.

| Result after the original five/ten-round rules | Action |
|---|---|
| Correctness failure, invalid calibration or incomplete data | Stop and retain evidence. No final rounds. |
| Confirmed regression on any guarded path including busy | Reject and stop. No final rounds. |
| Either screen defers, including unresolved protection or gain | Defer and stop. No final rounds. |
| Keyed screen returns advance, busy returns clear and independent code review approves | T3 alone collects one ten-round final per device/path using unchanged final mode. Report even a miss or inconclusive AC2 result. |

No selective reruns. T3 owns all timed collection. T4 only analyses the recorded arms and evidence, including a stop decision if applicable.

### T4 — Final comparison

- **Kind** perf · **Risk** low · **Depends on** T3 evidence at the exact recorded T7 and T3 SHAs. **Owns** validation/component-compare* only.
- **Acceptance** AC1–AC5 under the comparison rules above. Publish raw trials, errors, paired order, load, hashes, both clocks, path and fixture distributions and uncertainty for both devices. Identify residual costs and separate partial wins from the 50% decision.
- **Verify** offline replay only. Audit T3 records of both arms, negative controls, sham and slow-tail checks, lifecycle, trace, whole-item checks and cross-browser reader regressions. No new timing or browser runs. Keep S48 visible. No consumer changes, merge, release or deployment.
