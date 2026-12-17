# 0036-t5 — Calibrate paired component load measurements

- 2026-12-18 · Dispatch open, CI confirmed and project benchmark window reserved. Check load before each pair · Kind perf · Risk low
- [Ledger 0036](../wip/LEDGER.md) · [Spec](../specs/0036-component-load.md) · [Plan T5 and comparison rules](../plans/0036-component-load.md)
- Branch `orch/0036-t5-paired-load` · T3 isolated checkout · port 5565 · draft PR against `orch/0036-t1-component-load`
- Exact implementation base [#104](https://github.com/pepperhorn/ph-scoreview/pull/104) at `723814c6a9265f28017a592328492d1e2aad6500`. Lead docs parent `7b2601d3b2e5e02f7881ff19b0d978b0804630c9`. Record dispatch commit supplied by lead. Approved plan blob `d98108e7f670d24ea73eec667cdf0bd9ec599a41` at `8f34fded4fd9013d3d7ecbd0a868616b297ac771`.

## Goal and context

Build a reproducible paired runner for AC1 and AC5 that distinguishes a real speedup from two noisy runs of identical code. No production candidate yet. Read the approved plan and spec from main at the dispatch commit with git show. Read the [T1 return](2026-12-17-0036-t1-component-load--codex-to-lead.md) on the implementation base and [independent review](https://github.com/pepperhorn/ph-scoreview/pull/104#pullrequestreview-6391981090). Both 120-trial T1 same-build windows were invalid. Browser profile affects module transfer counts independently of worker creation. GBrain projects/scoreflow-music-reader/component-load-0036.

## Scope

Use the reviewed unmerged stack exception in the plan. Verify base SHA and branch tip before branching. Copy only this dispatch from the lead docs commit into your branch for the first acknowledgement commit. Stop if the base moved. Own validation/component-load*, validation/fixtures/component-load/**, validation/component-pair* and your two handoffs. Leave historical JSON unchanged. No changes to production, consumers, scripts outside scope, dependencies, CI, motion, clocks, thresholds, 0034 or the ledger. No merge, release, deploy or delegation.

## Acceptance criteria

- [ ] Extend the corrected T1 harness with single-round selection, desktop and phone rotation, AB/BA pairing, load preflight and reproducible SHA256 manifests of harness, fixtures, inputs and actual served assets. Preserve legacy ordering. Record both arm revisions, versions, failures and raw trials. Keep fresh cold processes.
- [ ] Implement the plan's paired whole-round seeded bootstrap, median and nearest-rank p95 rules and separate final versus screening outcomes. A five-round apparent regression is provisional. Extend to ten using all data before rejection. Test a noisy null, identical arms, an obvious gain, a slow tail, missing or corrupted data, asset mismatch, overload and retry exhaustion.
- [ ] Run ten paired rounds of identical builds, retaining all invalid windows and reasons. Observe the 0.75 per-CPU ceiling, 15-minute preflight bound and maximum two retries per pair. No cherry-picking. If the window fails, return the evidence for rescheduling. No candidate claims from calibration.
- [ ] Test a 120 ms fading pointer-transparent cover over the notation. Ensure the endpoint cannot precede readable notation. Keep post-clock pixel verification and avoid adding screenshot latency to the timed interval. Document residual limits.

## Verify with

Before handback run npm ci, Chromium setup, then npm run check && npm run build && npm run test:manifest && npm run test:validation. Also run node --test validation/component-load-calibration.test.mjs, new paired tests, node validation/component-load.mjs smoke, lifecycle and trace separately, npm run test:clock-embed and npm run test:playback-follow. Record exact new CLI commands and hashes. Run orch-deslop and repeat verification. Keep expensive work serial and outside timed rounds.

Broken cases required before merge. On T1 reproduce the short cover slipping past the end mark with a scratch fixture. On candidate require rejection or readiness only after removal. Verify stale, seek, faint, covered and preload modes each fail for their intended reason. With an injected slow tail the comparison must reject a win. With identical arms it must neither award a win nor flag a regression. Prove both outcomes on the same implementation. Report any missing proof as partial. In the real browser sample all four songs on both viewports, confirm visible noteheads, seek and external cursor, and retain the full paired report. No timing claim from resized desktop as a physical phone.

## Open questions

None for tooling. Escalate missing quiet time or an unresolvable visibility check. Do not weaken the gate.

## Receiver ack

2026-12-18 · Codex accepts T5. I verified dispatch `8e51be3baa3ac4ca9cc912b5f3e57b327b0ede4c`, plan blob `d98108e7f670d24ea73eec667cdf0bd9ec599a41`, and the fetched T1 tip `723814c6a9265f28017a592328492d1e2aad6500` against #104, its independent approval and three green checks. I will extend only the validation harness, tests, evidence and T5 handoffs on this stack. I will reproduce the short cover, verify interaction on both viewports, and attempt ten paired identical-build rounds with the approved quiet, retry and uncertainty rules. I will retain failures, report missing proof and open a draft against T1. No production change, speed claim or merge. GBrain context from `projects/scoreflow-music-reader/component-load-0036`.

2026-12-18 · R1 · Codex (OpenAI gpt-6.3-astra) resumes [#105](https://github.com/pepperhorn/ph-scoreview/pull/105#pullrequestreview-6394446331) at `edfbb44b9dd115a68025cf9fb4516c1445235c06` on the unchanged T1 base. Per [lead disposition](https://github.com/pepperhorn/ph-scoreview/blob/432cd3cc538dca0eaf96e0f931ef39a0e91ef6b1/docs/wip/LEDGER.md), I will admit the two planned T2 inputs, require explicit visibility targets and investigate observed phone slowdowns with matched rounds. I will keep all desktop guards, A/A and final criteria, preserve prior evidence, and run one new ten-round calibration after cleanup. No production edits, delegation, merge or watch.
