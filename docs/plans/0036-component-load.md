# Plan 0036 — Component load measurement and optimisation

- [Spec](../specs/0036-component-load.md) · **Base** main be623b34c9e15a7d02fa0966e394492ef8528411
- **Whole item** npm run check && npm run build && npm run test:manifest && npm run test:validation, dedicated benchmark and base/candidate comparison.

## Approach

Stage one owns a standalone validation harness only. Exercise the built library via a production React host with local assets and Playwright Chromium. No application edits or internal performance flags. The existing validation/performance.mjs covers musical performance. Keep load testing separate. Stage two revises this plan from measurements before assigning production files. No production edit is authorised by the measurement task.

At base, PepperScore.tsx:499–504 opens a channel and warms Verovio. verovio-runtime.ts:236–240 stops the shared worker on final close, covered by verovio-warmup.test.ts:60–67. import.ts uses a separate per-import worker. Distinguish both. The bundled Verovio module is about 7 MiB uncompressed. Compare cold fetch, evaluation and WASM startup against import, engraving and reveal. CSS opacity and transform may finish after onReady. Do not assume a bottleneck. Record unavailable breakdowns explicitly.

## Verification risks

Before choosing a fix, prove the harness rejects a stale score and an unresponsive seek even with a fast onReady. Observe worker construction and termination without altering scheduling and compare uninstrumented timings. Sample cold start with a fresh Chromium process per trial and no shared browser profile. Warm changes use the same document after a real initial mount. Isolate keyed from in-place changes. Record cache conditions, server compression, build and browser versions, CPU/load, settings, viewport, fixture hashes, trial order and timeouts. No parallel performance runs. Capture at least 20 valid desktop samples per path balanced over fixtures, plus a phone smoke for each path. Keep failures in the report. For final claims repeat on phone and compare alternating matched runs with per-fixture distributions. T1 owns the negative controls and baseline before any optimisation. The later implementation owner must reproduce both controls and compare identical harness revisions.

## Tasks

### T1 — Reproducible baseline and critical path

- **Kind** perf · **Risk** low (isolated validation only) · **Depends on** none
- **Owns** validation/component-load* and validation/fixtures/component-load/** plus own dispatch and return handoffs. No existing production, package script or workflow files. No overlapping ownership with 0034.
- **Acceptance** AC1 and baseline halves of AC2–AC5. Publish commands, summary, stage timing evidence and bounded sample data with the handoff. Identify plausible changes and estimated reachable savings by path, including evidence against them. No benchmark-only speedup claims.
- **Verify** npm ci, npm run build, node validation/component-load.mjs, npm run test:clock-embed and npm run test:playback-follow. Document negative-control commands separately. Run whole-item validation before PR handback. Record load-sensitive failures without changing thresholds.

## Merge order and follow-through

The lead can consume T1 evidence from a reviewed branch without merging. Compare the candidate against the pinned base with the identical harness applied to both. After T1 evidence, add concrete implementation and integration tasks, ownership, failure tests and dispatch handoffs. Require cross-vendor plan approval on the revised blob before touching worker lifecycle or concurrency. Test same-turn takeover versus real teardown, URL changes, worker crashes, concurrent channels, stale requests, heap recycling and cancellation. A lingering worker after genuine teardown is a failure. Investigate overlapping cold work, redundant imports, layout passes and reveal timing independently of worker reuse.

## Risks

0034 T2 owns reader, import and renderer files. Reserve disjoint performance files only after checking both diffs. Serialize any overlapping edits and never take another task's changes. The host may change its own keys or preloads, so keep this benchmark independent. External First Songs measurements are supplemental. Keep S48 visible when interpreting timing variation.
