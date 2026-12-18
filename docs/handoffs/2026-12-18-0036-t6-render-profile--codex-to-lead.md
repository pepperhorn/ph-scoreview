# 0036-t6 — Stock reader profile checkpoint

2026-12-18 · Partial return to lead · [Dispatch and ack](2026-12-18-0036-t6-render-profile--lead-to-codex.md) · [Ledger](https://github.com/pepperhorn/ph-scoreview/blob/153ec746c6cfbd7bad04a955a2036b28f8b967d9/docs/wip/LEDGER.md) · [Spec](https://github.com/pepperhorn/ph-scoreview/blob/153ec746c6cfbd7bad04a955a2036b28f8b967d9/docs/specs/0036-component-load.md) · [Plan T6](https://github.com/pepperhorn/ph-scoreview/blob/153ec746c6cfbd7bad04a955a2036b28f8b967d9/docs/plans/0036-component-load.md) · [T5 return](2026-12-18-0036-t5-paired-load--codex-to-lead.md)

**Ready for a separately reserved timing window.** All 31 validation scripts passed across runs before and after cleanup. Neither full invocation finished uninterrupted. No matched run, performance claim, T3 recommendation, push or PR yet.

- Dispatch `153ec746c6cfbd7bad04a955a2036b28f8b967d9` · approved plan blob `d98108e7f670d24ea73eec667cdf0bd9ec599a41`
- Branch `orch/0036-t6-render-profile` in `/home/shaun/.t3/worktrees/ph-vexflow-view/t3-c40d4b16-3909e206c0344503`
- Base and eventual draft target `orch/0036-t5-paired-load` at `30d8008c9149fa49d85b59e982689cb202d6e27e`, matching local tracking and origin at dispatch. Deferred T2 excluded.
- Ack `d7a668f23c518443b95beb8c4e828aa72c88c8c5` · profiler `6de70427f1c0487c5eb728c9bef287b1dfe4e12d`
- Scope limited to validation/component-profile*.mjs and both T6 handoffs. No production, dependency, harness, consumer, motion, metric, API, ledger, ABC, release or deployment changes. The unchanged T5 runner used loopback 5565. No separate dev server on 5566.

## Goal and acceptance

Measure how much work before visibility can be avoided on stock cold, keyed and same-reader loads. Record stages, frequency, overlap, instrumentation effect and evidence against any saving. Require a credible 5% reduction on a targeted path across fixtures before proposing a specific mechanism. Keep settled interaction as the endpoint. Leave motion and metric decisions to the human. Changes to retention, worker lifetime, queueing or concurrency need fresh plan review.

## Offline evidence

I verified all 30 checksums under `~/.cache/pepperscore/0036/t2-timing-r1-20261217T215631Z-erR1YlfZ/` and replayed the saved reports through T5 verifiedPairs. This table describes the two **stock** A/A arms together for each device and path, 80 accepted trials per row. All times are milliseconds, median / nearest-rank p95. The phone is a Chromium viewport.

| Device and path | First visible | Visible to stable | End |
|---|---:|---:|---:|
| Desktop cold | 676.15 / 809.4 | 517.15 / 517.8 | 1226.4 / 1352.2 |
| Desktop keyed | 580.25 / 883.1 | 517.0 / 517.8 | 1125.45 / 1416.6 |
| Desktop same | 121.0 / 196.2 | 116.55 / 259.0 | 266.15 / 461.0 |
| Phone cold | 666.95 / 859.6 | 517.1 / 517.7 | 1217.6 / 1403.9 |
| Phone keyed | 584.4 / 886.6 | 517.0 / 517.9 | 1127.2 / 1436.0 |
| Phone same | 130.6 / 189.0 | 165.9 / 297.2 | 326.4 / 519.1 |

All 320 cold and keyed samples took ≥450 ms from visible to stable. Only four of 160 same-reader samples did, with first visibility at 215.2–254.3 ms. Separately, the stock screen arm had four such same-reader cases in 80 samples, all Long at 237.7–305.9 ms. The CSS at styles.css:64–66 delays the scale reset by 160 ms and takes 500 ms to return to normal size. The saved reports do not identify which transitions ran. Check transition events in fresh traces before attributing the tails.

For scale, unchanged median visible-to-end cost would leave about 63 ms cold and 13 ms keyed before visibility at half the desktop A/A median. A 5% reduction before visibility is about 34 ms cold, 29 ms keyed and 6 ms same. These are illustrative budgets. Medians need not add, and the same-reader transition depends on when painting ends.

In render.ts:471–472 and 555–584, the natural-width attempt can only apply to Short among these fixtures. Other probes can change the bar count when a line wraps. Even equal options and measure counts do not establish equivalence. The bounded probe in notation/mei-view.ts:182–218 can close the document early. Sharing its layout without checking document content, breaks and spans could change the score. The profiler counts matches as leads only.

## Decisions made

- [Runner](../../validation/component-profile.mjs) archives the exact T5 harness and production inputs into both scratch builds and the committed profiler separately. Only B preloads the [observer](../../validation/component-profile-observe.mjs) in Node. Both run the pinned round command. The T5 window enforces order, rotation, load and retries. The report retains attempts, raw traces, fixture and served-file hashes and errors.
- [Analysis](../../validation/component-profile-analysis.mjs) matches requests by worker and id, records nested stage costs and separates startup overlaps. It rejects missing outer replies and mismatched songs. Late attachment can miss worker internals. Missing inner timings stay null. Queue time is worker arrival to dequeue. Conversion covers loadData through getMEI. The WASM call covers only part of factory work. The pinned trace's independent replay supplies a separate import/factory estimate. Physical presentation time is unavailable. The pinned DOM, geometry, interaction and pixel checks remain authoritative.
- The observer resolves the already evaluated toolkit URL from the worker module map at WASM instantiation. Chromium smoke confirmed the observer works. Its overhead still needs measurement. Five matched rounds provide diagnostic B/A estimates with T5's paired bootstrap. They cannot award AC2.
- GBrain context from `projects/scoreflow-music-reader` and `projects/scoreflow-music-reader/component-load-0036`. Lead owns write-back.

## Verification and remaining work

On Node 26.12.0 all four files passed node --check. All four offline tests passed, including six historical trace sequences with synthetic request metadata, missing reply, missing layout, wrong song, teardown and unavailable inner stages. An additional Node VM simulation passed page message capture, event draining, worker step and reply capture and termination. It did not run Chromium.

```sh
for source in validation/component-profile*.mjs; do node --check "$source"; done
node --test validation/component-profile.test.mjs
git diff --check 30d8008...HEAD
git diff --stat 30d8008...HEAD
```

SHA-256 values at the initial offline checkpoint

```text
90813287d93351ddc42c3a1f76a29e668b20c32b13c9cc3d62c2d2d2775c6f90  aa.json
7f3ec2fb21d75e8b024f7e726ba1414b2580f0a14c70bed689988f44befcad13  screen.json
a36b99c2ec2f0867dab035eb691a49e8102286d28da6789ddca99c56a6cd8920  T5 harness git archive
4a7cd9780d7a607c2a92511c4a75bec6393f5a39c3e6b924e5efd476ec579da1  historical harness files
3ee857dc736760b0aba08fad89dd9e6f91c34d3a66dc37997d680c1c6271292c  historical stock inputs
d3e62b0474d25f76eb334743faada89ee41cc60314baa4615fb549be8d2fc7a0  validation/component-profile-analysis.mjs
6d44088956c8d8c19128011ab9920cb1ab9bfb10a24aa6af8519af2fae2cfdeb  validation/component-profile-observe.mjs
799e7536caef041a9201bec18310cf6ec3bf02c0f49051861a2847628f60b15b  validation/component-profile.mjs
4b20302dc59410a207ffe42f0cf3216d94d05a69c0063987a66a28aad3c3705b  validation/component-profile.test.mjs
```

## Proof of done — non-timed verification

OpenAI gpt-6.3-astra high · Node 26.12.0 · Chromium 153.0.8010.12 · offline checkpoint `c7a56ed736fbf9ab27c33ef3198a238fc1d06606` · verified profiler `0d85601cb9a2ffeaba31453ac1f22dd1bd8a922c`

Evidence directory `/home/shaun/.cache/pepperscore/0036/t6-verify-20261217T231546Z-tDp51TBe`. All 83 SHA256SUMS entries verified. The manifest digest is `9755734ccec3b70d56324b3e54c4cc47e622de64c7f67551a3716bce8bc61a1f`. The first pass used the clean offline checkpoint. The second applied cleanup.patch to that checkpoint before committing per orch-deslop. All four profiler file hashes in cleanup-files.sha256 match the verified commit.

- Setup, type checks, build, manifest and focused tests passed twice. First pass 22 tests, second 23. Both package suites passed twice, 716 PepperScore and 295 editor tests. The verification log and continuation commands cover all 31 validation scripts in order on each pass.
- First pass completed 30 scripts. The combined command session exited 143 during PDF. No assertion was logged. Standalone npm run test:pdf passed with a 311 ms longest timer gap. Second pass completed 21 scripts then failed the large-score highlight check at 899 ms against 500 ms. The first pass took 112 ms. At the unchanged threshold the standalone retry passed at 98 ms. All nine scripts after it passed in order, including PDF at 276 ms. No budget change. Keep S48 open. The first audit of script counts included the parent command. The corrected coverage.mjs verifies that header separately.
- Pinned trace passed twice across cold, keyed and same. The Short note click sought to 0.5 s, the external cursor reached the note and the minimum ink was 0.802. Each teardown ended with zero workers, channels and audio contexts. Independent module and factory replay is recorded in trace.json. It cannot establish the production factory boundary.
- Both passes rejected all five deliberately broken cases with exit 1 and zero completed trials. Despite onReady for Short, the stale case saw B instead of C and the seek case got no callback. Faint notation failed stability. The covered case had zero ink. The preload case fetched JS before the clock.
- Each observer smoke passed 24 trials on the four stock songs across desktop 1280×820 and phone viewport 390×844. It checked visible geometry, notehead pixels, fonts, second-note click, seek, external cursor and disposal. Minimum ink 0.512. Removing a probe reply from a copy of each of the six device/path traces made the analyser reject every copy. One first-pass cold import reached the worker before attachment and its queue time is null. The second pass captured all reported stages.
- orch-deslop removed a duplicate trace read and repeated event scans. The observer now records only input lengths for comparison. A regression test covers equal options and measure counts with different MEI lengths. Nine of 24 post-cleanup smoke trials had matching options and full measure counts, but **all 24** last probes and final layouts received different input lengths. Desktop Short received 4,364 vs 4,435 characters. Desktop Triplets received 8,890 vs 8,961. A key based only on options and measure count would miss this distinction. These counts establish no timing benefit.
- Both passes verified 186 production inputs and 12 harness files against stock. The trace and smoke hash only component-load files (`7b8e15c921ebc6b07ee149227292891e3d99171f9e4886e110f330629d61cb54`). The separate paired harness digest, including component-pair, and stock input digest match the offline values above. The dist, bundle, served JS and delivered assets also matched the saved stock manifests. The scope audit against T5 contains only four profiler files and two T6 handoffs. The main comparison also contains inherited T1 and T5 changes.

### Reproduce the non-timed checks

Run serially. The evidence directory includes verify.sh, diagnostics.sh, observer.sh, validation.sh and continue.sh, raw logs and report audits. The observer smoke uses a disposable working directory for its output. Use a fresh evidence directory for another run.

```sh
npm ci
npx playwright-core install chromium
node --test validation/component-profile.test.mjs validation/component-pair.test.mjs validation/component-load-calibration.test.mjs
npm run check && npm run build && npm run test:manifest && npm run test:validation
node validation/component-load.mjs trace
# Each command below must exit 1 with the expected failure.
node validation/component-load.mjs stale
node validation/component-load.mjs seek
node validation/component-load.mjs faint
node validation/component-load.mjs covered
node validation/component-load.mjs preload
```

## Remaining acceptance criteria and next decision

The five paired rounds per device and path, instrumentation cost, stage distributions, tail attribution and T3 recommendation are pending. The lead cleared only non-timed work. No baseline or candidate was collected in this checkpoint.

Only after separate exclusive clearance, recheck the remote T5 SHA, run the following commands with a new external evidence directory and preserve any partial report. Analyse only a complete run.

```sh
node validation/component-profile.mjs collect > "$OUT/profile.json" 2> "$OUT/profile.log"
node validation/component-profile.mjs analyse "$OUT/profile.json" > "$OUT/replay.json"
(cd "$OUT" && sha256sum profile.json profile.log replay.json > SHA256SUMS)
```

No open product question for this checkpoint. After proof, update this return with limitations and the T3 decision, then open a draft against T5 for independent review. No merge authority.
