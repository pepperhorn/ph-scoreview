# 0036-t6 — Profile reader rendering before selecting an optimisation

- 2026-12-18 · Dispatch closed · merged 6764bb5 · Kind perf · Risk low · port 5566
- [Ledger](../wip/LEDGER.md) · [Spec](../specs/0036-component-load.md) · [Plan T6](../plans/0036-component-load.md) approved blob d98108e7f670d24ea73eec667cdf0bd9ec599a41
- Lead parent cf962d1c846fd0b0b62a579d208cd699283390df. Base 30d8008c9149fa49d85b59e982689cb202d6e27e on orch/0036-t5-paired-load ([approved #105](https://github.com/pepperhorn/ph-scoreview/pull/105#pullrequestreview-6396853487)). Branch orch/0036-t6-render-profile in T3 isolated checkout. Draft PR targeting that T5 branch.

## Goal and context

Find the attainable critical-path saving on the reviewed stock reader. T2 worker reuse is deferred under the screening rules, so do not include it. Stock and candidate had similar cold medians. Keyed gains of 39.1% desktop and 37.8% phone viewport did not meet AC2. Same-instance protection remained uncertain and the busy comparison was incomplete. Read dispatch, ledger and approved plan via git show at the lead dispatch commit. Read the [T5 return](2026-12-18-0036-t5-paired-load--codex-to-lead.md) on the stack base. Prior diagnostic evidence at ~/.cache/pepperscore/0036/t2-timing-r1-20261217T215631Z-erR1YlfZ/ is read-only. GBrain projects/scoreflow-music-reader/component-load-0036.

## Scope and acceptance

Own only validation/component-profile* and your task handoffs. Copy the dispatch from its lead commit to the branch and acknowledge first. No production, pinned harness, dependencies, consumer, API, motion or metric edits. No merge, publication or deployment.

- [ ] Account for module and factory startup, worker queue, conversion, probes, final layout, first visible geometry and settled interaction on each cold, keyed and in-place path. Capture per-fixture frequency, overlap and overhead. Distinguish first paint from fully readable notation. Investigate high same-instance tails and transition state. Record unobservable stages and evidence against each proposed saving.
- [ ] Require plausible ≥5% pre-visible improvement on a targeted path across fixtures before recommending T3. Specify exact mechanism, files, cache keys, invalidation, lifetime and failure recovery or recommend skipping T3. Do not implement it. Any retained state, worker lifetime, queue or concurrency change needs fresh plan review. Human motion and metric decisions remain pending.

## Verify with

Start offline analysis and source work only. Heavy checks and exclusive timed collection require lead clearance. Return a checkpoint if ready earlier, without polling. Keep the pinned harness and production input hashes identical. Record SHA256 manifests. During an exclusive window run matched instrumented and uninstrumented stock trials for five rounds per path/device with rotated fixtures, AB/BA pairing, fresh cold processes, preflight, rejection retention and retry limits per plan. Record raw evidence, median, p95 and instrumentation effect. Diagnostic traces cannot replace acceptance measurements.

Run node validation/component-load.mjs trace and all five pinned negative controls. Broken case: feed a stale song or missing seek and prove failure. On stock fixtures require correct visible glyphs, seek and external cursor. Verify the profiler rejects an incomplete trace or marks unavailable stages explicitly. Whole-item verification before return: npm ci, Chromium setup, npm run check && npm run build && npm run test:manifest && npm run test:validation. Run orch-deslop and repeat checks. Never hide failed trials.

## Receiver ack and return

No open product question for investigation. Commit acknowledgement first. Return separate handoff with scope audit, revisions, commands, proof, uncertainty, limitations and next decision. No delegation.

### Receiver ack — 2026-12-18

I verified the local and remote T5 tip at `30d8008c9149fa49d85b59e982689cb202d6e27e`, read the T5 return and read the ledger, spec, plan and dispatch at `153ec746c6cfbd7bad04a955a2036b28f8b967d9`. The approved plan blob matches. GBrain context came from `projects/scoreflow-music-reader` and `projects/scoreflow-music-reader/component-load-0036`.

I own only validation/component-profile* and these two T6 handoffs. I will profile stock T5 without deferred T2, keeping production, harness, motion and clocks unchanged. I will first analyse saved evidence, author the profiler and run lightweight offline tests. I will return a checkpoint before heavy checks or timed collection unless the lead clears those steps. The later five matched rounds per device and path will measure instrumentation cost, stage overlap, transition and tail behaviour with all attempts retained. I will recommend T3 only with a credible 5% pre-visible saving across fixtures. Motion, metric and any changes to retained state or concurrency remain separate decisions. The eventual draft targets orch/0036-t5-paired-load. No merge or release.
