# 0036-t6 — Stock reader profile, partial return

2026-12-18 · Partial return to lead · [Dispatch and ack](2026-12-18-0036-t6-render-profile--lead-to-codex.md) · [Ledger](https://github.com/pepperhorn/ph-scoreview/blob/153ec746c6cfbd7bad04a955a2036b28f8b967d9/docs/wip/LEDGER.md) · [Spec](https://github.com/pepperhorn/ph-scoreview/blob/153ec746c6cfbd7bad04a955a2036b28f8b967d9/docs/specs/0036-component-load.md) · [Plan T6](https://github.com/pepperhorn/ph-scoreview/blob/153ec746c6cfbd7bad04a955a2036b28f8b967d9/docs/plans/0036-component-load.md) · [T5 return](2026-12-18-0036-t5-paired-load--codex-to-lead.md)

**Inconclusive.** The first exclusive window produced 6 of 30 valid matched pairs. The second desktop cold round stopped after two overloaded attempts and a 15-minute preflight expiry. No correctness failure. Release this window and reserve a fresh one before deciding T3. The stacked draft is for tooling review only.

- Dispatch `153ec746c6cfbd7bad04a955a2036b28f8b967d9` · approved plan blob `d98108e7f670d24ea73eec667cdf0bd9ec599a41`
- Branch `orch/0036-t6-render-profile` in `/home/shaun/.t3/worktrees/ph-vexflow-view/t3-c40d4b16-3909e206c0344503`
- Base and draft target `orch/0036-t5-paired-load` at `30d8008c9149fa49d85b59e982689cb202d6e27e`, matching local tracking and origin at dispatch. Deferred T2 excluded.
- Ack `d7a668f23c518443b95beb8c4e828aa72c88c8c5` · profiler `6de70427f1c0487c5eb728c9bef287b1dfe4e12d`
- Scope limited to validation/component-profile*.mjs and both T6 handoffs. No production, dependency, harness, consumer, motion, metric, API, ledger, ABC, release or deployment changes. The unchanged T5 runner used loopback 5565. No separate dev server on 5566.

## Goal and acceptance

Measure how much work before visibility can be avoided on stock cold, keyed and same-reader loads. Record stages, frequency, overlap, instrumentation effect and evidence against any saving. Require a credible 5% reduction on a targeted path across fixtures before proposing a specific mechanism. Keep settled interaction as the endpoint. Leave motion and metric decisions to the human. Changes to retention, worker lifetime, queueing or concurrency need fresh plan review.

## Historical stock evidence, separate from timing R1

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

## Exclusive profiling window R1

[Reservation](https://github.com/pepperhorn/ph-scoreview/blob/fb1f2c102800ae7f15e9bf3425a89bce18843713/docs/wip/LEDGER.md) · clean measured head `6bb6213c3bd4c4f4c304f9980dd752086c568f31` · Node 26.12.0 · Chromium 153.0.8010.12 · WSL2, 12 available CPUs · 18 December 2026, 00:37:26–01:09:34 UTC.

One run of `node validation/component-profile.mjs collect` exited 2. A temporary local systemd user service kept the runner independent of the shell session timeout seen during verification. Both builds used the pinned T5 sources. I checked the remote base before and after the run. It remained unchanged. The stock production inputs, harness files, library dist, host bundle, served JS, delivered assets, environment and fixtures match the saved T5 stock calibration. The observer runs only in B. Each cold song uses a fresh Chromium process. Each warm sequence starts with Primer.

| Round, one-based | Path and device | Order | Peak load per CPU | Disposition |
|---|---|---|---:|---|
| 1 | Desktop keyed, initial | AB | 0.811 | Pair excluded, retry passed after 510 s of preflight |
| 1 | All six completed pairs | AB | 0.740 | 48 accepted trials |
| 2 | Desktop cold, initial | BA | 1.000 | Pair excluded |
| 2 | Desktop cold, retry 1 | BA | 0.991 | Pair excluded after 285 s of preflight |
| 2 | Desktop cold, retry 2 preflight | — | 4.717 | Minimum 0.854 across 62 readings in 900.002 s. Neither arm started |

I checked all 72 completed trials, including the 24 excluded solely for load. Rotation, order, retries, assets, milestones, ink and all 36 instrumented traces passed the audit. Minimum ink was 0.512. Every accepted pair used AB. There is no accepted BA observation to separate order effects. No selective rerun, threshold change or pooling with another window.

### Evidence and reproduction

All attempts and preflight readings are in `/home/shaun/.cache/pepperscore/0036/t6-timing-r1-20261218T003707Z-AjV61sUI/profile.json`. The same directory contains the command, logs, status, audit and 12 verified SHA256SUMS entries. These commands verify the incomplete data without timing or calculating a five-round estimate.

```sh
OUT=/home/shaun/.cache/pepperscore/0036/t6-timing-r1-20261218T003707Z-AjV61sUI
(cd "$OUT" && sha256sum --check SHA256SUMS)
node "$OUT/audit.mjs"
```

```text
9c5379dcd36f1e044263e5322f255c572dc976a0f65aec7019cb2af33d2af407  profile.json
c9ab0a1b95d79b67e4966f51a8ffc115b6573b8dc1ba20c0b31d200aa2a13513  profile.log
c8c9c591771db8989f5f5cb6072eed30fe4c099489ba5dd294d3d6701bf602d0  SHA256SUMS
a36b99c2ec2f0867dab035eb691a49e8102286d28da6789ddca99c56a6cd8920  harness archive
54f2849ca8a58c68e87e09104b1f1e4460c29a2e95299f5916eae86a3af20427  profiler files
```

## Remaining acceptance criteria and next decision

The lead can release R1. Request one fresh exclusive five-round run with unchanged limits on a quieter host. Do not resume at round two or combine windows. Only after clearance, recheck the base, use a new persistent directory and run `node validation/component-profile.mjs collect`. Retain every attempt. On complete success replay with `node validation/component-profile.mjs analyse REPORT`.

Stage distributions, instrumentation overhead, reveal and tail attribution, conservative savings and the T3 decision remain open. The smoke evidence argues against assuming identical layouts from matching measure counts and options. It cannot establish a 5% gain across fixtures. Do not start T3 on this evidence. No motion or metric change, merge, release or deployment authorised.
