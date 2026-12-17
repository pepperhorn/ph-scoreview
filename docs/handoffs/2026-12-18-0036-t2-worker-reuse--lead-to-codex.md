# 0036-t2 — Reuse idle Verovio workers across direct keyed replacements

- Dispatch open · 2026-12-18 · Kind perf · Risk high · port 5562
- [Ledger](../wip/LEDGER.md) · [Spec AC2–AC5](../specs/0036-component-load.md) · [Plan T2 and comparison protocol](../plans/0036-component-load.md) blob d98108e7f670d24ea73eec667cdf0bd9ec599a41
- Lead parent 57b2687929685a882f6861f0759745975855d2a4. Implementation base 30d8008c9149fa49d85b59e982689cb202d6e27e, independently approved [#105](https://github.com/pepperhorn/ph-scoreview/pull/105#pullrequestreview-6396853487) with green CI.
- T3 isolated checkout · branch orch/0036-t2-worker-reuse · draft PR against orch/0036-t5-paired-load using the approved unmerged stack exception.

## Goal and scope

Reduce keyed song change time without retaining an orphan worker, accepting stale renders or delaying a replacement behind old work. Read the plan and spec at the supplied lead dispatch SHA with git show. Read the [T5 return](2026-12-18-0036-t5-paired-load--codex-to-lead.md) on the stack base. GBrain projects/scoreflow-music-reader/component-load-0036. Check the T5 tip before branching and copy only this handoff from dispatch into your branch. Commit acknowledgement first.

Own packages/pepperscore/src/lib/verovio-runtime.ts, its sibling verovio-warmup.test.ts, validation/component-reuse* and your task handoffs. The 0034 reservation is active. No edits to the pinned runner, worker, protocol, component, CSS, API, dependencies, consumers, CI, 0034 or other paths. No merge, release or deployment. Keep S48 open.

## Acceptance criteria

- [ ] Implement every T2 lifecycle condition in the approved plan. Remove channels synchronously, decide compatible takeover on open before warmup, guard messages, errors and microtask by generation and identity. Immediately terminate on busy final close, including cancelled but outstanding work, failed or uncertain state and heap threshold. No persistent pool. Bound direct takeovers to 32 per generation. Never disrupt another live reader.
- [ ] Any non-superseded error reply disqualifies takeover. Test failed module loads before and after first request. For a previously unproven takeover with first load failure, retry once in a fresh worker only for still-current work if safe. Otherwise avoid unproven takeover and document the fallback.
- [ ] Demonstrate at least 100 distinct keyed swaps. Measure post-GC page and worker JS heap, per-generation WASM size and retained baselines at matching positions across recycle cycles. A lifetime peak alone cannot show release. Prove bounded retention, final zero workers and subscriptions. Include StrictMode, empty-frame disposal, rapid A/B/C, URL changes, stale replies/errors, concurrent readers and recovery.
- [ ] Screen keyed end time only as the declared gain target. Retain cold and same-instance protections. Provide separate busy import and busy layout replacement comparisons using identical instrumentation on both arms and paired plan rules. Do not claim final 50% clearance.

## Verify with

Start source work now. T8 has priority for heavy validation. Until lead clearance defer dependency installation, builds and browser workloads. Return a resumable checkpoint if needed, no polling. Timing needs a separate exclusive window. Never time concurrently with other tasks.

Broken control required before merge. Use identical keyed reader fixtures on the T5 base and candidate, require the base to fail the idle worker reuse assertion and candidate to pass. Confirm busy final close terminates immediately on both, including large import and in-flight layout. Inject stale events and require wrong-worker handling to fail the corresponding guard test. Record commands, exact SHAs and proof.

Run npm ci and Chromium setup, npm run test -w pepperscore -- --run src/lib/verovio-warmup.test.ts, npm run test:embed, npm run test:clock-embed, npm run test:large and npm run check && npm run build && npm run test:manifest && npm run test:validation. Reproduce T5 controls, trace and lifecycle outside timing. Repeat verification after orch-deslop.

Only after explicit timing clearance use a clean checkout, unchanged reviewed harness files and an isolated persistent directory outside git. Record input hashes, full revisions, all trials, failures and logs. Earlier A/A windows are unusable. Run one fresh ten-round same-build calibration on the pinned base before any candidate timing. Do not pool, selectively rerun or relax limits.

```sh
B=30d8008c9149fa49d85b59e982689cb202d6e27e
C=$(git rev-parse HEAD)
node validation/component-pair.mjs aa "$B" > "$OUT/aa.json" 2> "$OUT/aa.log" &&
node validation/component-pair.mjs screen "$B" "$C" "$OUT/aa.json" keyed > "$OUT/screen.json" 2> "$OUT/screen.log"
```

Require calibration status calibrated and matching harness/environment. Verify the runner source hashes match the approved T5 code before timing. A five-round regression is provisional. Extend to ten retaining all data per plan. For phone slowdowns use the approved T5 investigation logic. Preserve inconclusive reports and defer rather than asserting improvement. Do not change motion or timing endpoints.

## Open questions and receiver ack

No product questions. Escalate ownership or measurement constraints. Acknowledge first, then return via the separate template with tested commits, evidence, missing proof, decisions and risks. Push only your branch. No further delegation.

### Receiver ack — Codex, 2026-12-18

Read dispatch c1bd15523383e9dc3e64698a4e163acbec812feb, ledger, approved spec and plan (blob above), 0034 reservation and T5 return. Verified the remote T5 tip, exact approval and three green checks at 30d8008c9149fa49d85b59e982689cb202d6e27e. GBrain context from projects/scoreflow-music-reader and projects/scoreflow-music-reader/component-load-0036.

I own only the runtime, warmup tests, validation/component-reuse* and T2 handoffs. I will allow only compatible, healthy, idle direct replacements, protect concurrent readers, test stale events and recycling, and compare keyed end time while protecting cold, same and both busy paths. Source and test authoring only until T8 clears heavy work. I will return a checkpoint if needed. No timing before an exclusive reservation, then a fresh ten-round A/A on T5 before any comparisons. No merge, release, deployment or final performance claim.
