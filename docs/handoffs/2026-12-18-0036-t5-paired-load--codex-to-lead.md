# Handoff 0036-t5 — Paired component load calibration (Codex to lead)

- 2026-12-18 · Return · Ledger 0036 · [Dispatch and acknowledgement](2026-12-18-0036-t5-paired-load--lead-to-codex.md) · [Spec](https://github.com/pepperhorn/ph-scoreview/blob/8e51be3baa3ac4ca9cc912b5f3e57b327b0ede4c/docs/specs/0036-component-load.md) · [Approved plan T5](https://github.com/pepperhorn/ph-scoreview/blob/8e51be3baa3ac4ca9cc912b5f3e57b327b0ede4c/docs/plans/0036-component-load.md)
- Dispatch `8e51be3baa3ac4ca9cc912b5f3e57b327b0ede4c` · plan blob `d98108e7f670d24ea73eec667cdf0bd9ec599a41` · ack `c5907db`
- Branch `orch/0036-t5-paired-load` against `orch/0036-t1-component-load` · T3 checkout `/home/shaun/.t3/worktrees/ph-vexflow-view/t3-e68d9234-1b5ab8ae47a4fe3b` · loopback 5565
- [#104 approval](https://github.com/pepperhorn/ph-scoreview/pull/104#pullrequestreview-6391981090) and three green checks verified on `723814c6a9265f28017a592328492d1e2aad6500`. Production equals `be623b34c9e15a7d02fa0966e394492ef8528411`. Review only the stacked range from that T1 tip through the draft head.

## Review corrections R1

- [Review 6394446331](https://github.com/pepperhorn/ph-scoreview/pull/105#pullrequestreview-6394446331) on `edfbb44b9dd115a68025cf9fb4516c1445235c06` · [Lead disposition](https://github.com/pepperhorn/ph-scoreview/blob/432cd3cc538dca0eaf96e0f931ef39a0e91ef6b1/docs/wip/LEDGER.md) · OpenAI gpt-6.3-astra · ack `585fe71`
- [Draft #105](https://github.com/pepperhorn/ph-scoreview/pull/105) still stacks on `723814c6a9265f28017a592328492d1e2aad6500`. Review that base through the draft head. Only `validation/component-pair*` and the two T5 handoffs changed in R1. Prior evidence is untouched. S48 stays open.
- Tested harness `bc40e837f8eca1fcad1e5ff708dd885c46cbd20a` · **Partial.** Code corrections complete. The only fresh benchmark exhausted its retry allowance. A new ten-round A/A reservation is required before candidate timing.

### Dispositions and proof

1. Accepted. The common screen and final input check now admits the exact file `packages/pepperscore/src/lib/verovio-warmup.test.ts` alongside `verovio-runtime.ts`. I cloned into scratch at the T1 base and appended a comment to each of the two real files. The disposable candidate `92628a27ea0dbb582afc0c79563857b52a61b324` exists only there. Both archives contained 186 inputs. Running `node validation/component-pair.mjs screen "$B" "$C" validation/component-pair-aa.json keyed` on the reviewed head built both arms, rejected the warmup test and exited 1 with zero pairs. Here B is the full T1 SHA and C the scratch commit. Replaying the same manifests with the revised check returns exactly those two paths. The corrected keyed screen and final commands built exactly the same two source manifests and passed the file check. Supplying the incomplete R1 report as AA then blocked both with `unexplained retry or overload`, exit 1 and zero candidate pairs, as required. See the [before and after results](../../validation/component-pair-review-r1.json). The focused tests reject lookalike paths, unrelated tests and lockfile changes, including deletions.
2. Accepted. Declare one or more distinct desktop paths at launch after `visible`. Missing, duplicate and unknown paths fail before preparation. The report records the command and target paths before any collection. Every declared path gets a gain flag and status. For one script changing only desktop same-instance visibility from 20 to 10 ms, the old ten-round analysis deferred. The new screen advances when targeting only `same`, defers for only `cold`, and reports advance for same, defer for cold and overall defer when targeting both. A confirmed untargeted keyed p95 regression still rejects the candidate. All desktop end times keep both regression checks and the 1.10 median upper bound. The keyed end-time screen keeps its original invocation.
3. Applied the lead decision. Phone sample counts remain matched on every path so an investigation has all paired data. A phone path with neither a slower median nor a slower p95 does not routinely need a median upper bound ≤1.10. Either slower point estimate at five rounds triggers ten rounds, retaining the first five and the flagged path. A signal first seen at ten also triggers the matched checks. An investigated path needs the same median bound. Only a median or p95 lower bound above 1 can reject at ten. A p95 interval spanning 1 stays inconclusive. Tests cover an unflagged phone median upper bound of 1.20 versus the same desktop data, a provisional median signal, a confirmed tail regression and a 1.10 p95 point estimate with an inconclusive interval. The latter does not reject. The A/A and T4 decisions, clocks, controls and thresholds are unchanged.

For later authorised comparisons, set B and C to full baseline and candidate SHAs and AA to a valid matching report. Specify the targets in the task before collecting data. An overall decision always covers every declared path. T2 still owns separate busy-replacement evidence.

```sh
node validation/component-pair.mjs screen "$B" "$C" "$AA" keyed
node validation/component-pair.mjs screen "$B" "$C" "$AA" visible same
node validation/component-pair.mjs screen "$B" "$C" "$AA" visible cold same
node validation/component-pair.mjs final "$B" "$C" "$AA"
```

### Fresh A/A evidence

**Inconclusive.** The [R1 paired report](../../validation/component-pair-aa-r1.json) records the only new window, run with `node validation/component-pair.mjs aa 723814c6a9265f28017a592328492d1e2aad6500` from clean `bc40e837f8eca1fcad1e5ff708dd885c46cbd20a`. Both arms used that T1 base. The command exited 2 after exhausting the two retries on the ninth phone cold pair. No selective rerun, pooling with earlier evidence or speed claim. Neither the earlier calibration on different harness files nor the partial R1 window can authorise a candidate.

From 16:20:34 to 16:36:23 UTC on 17 December, WSL2, 12 available CPUs, Node 26.12.0 and Chromium 153.0.8010.12. The run completed eight whole rounds and the desktop half of round nine. Of 55 attempts, 51 matched pairs (408 trials) met the load and correctness requirements. The remaining four attempts (32 trials) crossed 0.75 per CPU. No correctness failure. The accepted arm boundaries were 0.224–0.718 per CPU. Minimum notehead ink across all 440 trials was 0.512. A separate Python replay checked every attempt, rotation, order, load, milestone, ink and asset manifest. There is no ten-round estimate or interval.

| Phone cold, zero-based round | Attempt | Peak load per CPU | Outcome |
|---|---|---:|---|
| 5 | Initial | 0.830 | Invalid, retry passed |
| 8 | Initial | 0.755 | Invalid |
| 8 | Retry 1 | 0.828 | Invalid |
| 8 | Retry 2 | 0.782 | Invalid, stopped |

| SHA-256 | Digest |
|---|---|
| R1 paired report | `64ed8fcacbe48011119e27bb57815f968bd09bfce53e2ebb092bd3deb85baac5` |
| R1 harness archive | `d8b77463c64a02e4dba7cd1a93fe947af6227d663aa211e96d98a5317a210e82` |
| R1 harness files | `4a7cd9780d7a607c2a92511c4a75bec6393f5a39c3e6b924e5efd476ec579da1` |
| Input archive | `51c3f0bc4a68bf4ba9c70536e2dbbc6d5b14619ed4bcead5129b9e0b191d9b54` |
| Library dist | `4a6e34763852f281b19de7e76670dbea77df644d19e3cb83490442bd68b93756` |
| Vite bundle | `6c6e2c096215d85b1e05f9a3e1a2b05ae941f41803c33f3031e83b5271cc7e54` |
| All served files | `9518aa06083de7dbb76284270cfd9d7d4356bc41031d892367abc9c808bf318a` |

### Verification and limits

I ran the setup, both test files, smoke, fade, lifecycle, trace, all five negative controls, clock embed, playback follow and the four repository checks listed below on `59f2444ace9cbe6fd1cc918d37d2011dd11109ee` and again on `bc40e837f8eca1fcad1e5ff708dd885c46cbd20a`. The first suite stopped at the PDF export gap of 938 ms against 500 ms. The isolated strict rerun passed at 221 ms. During orch-deslop I removed redundant phone summary work and replaced fixture offsets with explicit rounds. The entire post-cleanup repository suite passed in one run, including PDF at 249 ms. No threshold changes.

Both 24-trial Chromium smoke runs passed for Short, Triplets, Compound and Long across desktop and phone viewports, with visible noteheads, click-to-seek and external cursor. Minimum ink was 0.512. Fade stability came 160.6 and 145.1 ms after insertion, both at opacity zero. Each of stale, seek, faint, covered and preload exited 1 for the original reason, with zero completed trials. Lifecycle and trace passed separately, with no active workers, channels or audio left in any traced path. The original T1 broken-cover evidence below still applies. The browser host did not change.

The [R1 reproductions and control results](../../validation/component-pair-review-r1.json) have SHA-256 `f19cc1bfd54509af36a4f5c11fa3c47e3c3b0b6088fa0dfc84cd9df2a48d2147`. Evidence commit `34cd7178b94424955500c8b13c957d0fb8d372de`. Offline replay of the prior samples produced byte-identical A/A and T4 analysis JSON before and after R1. This checks decision parity only.

```text
- 0 errors
- 0 warnings
- 0 hints
Demo build uses the library dist (worker chunks and Verovio files match) and ships its notices
GM manifest: 128 local packs, 16 icons and playable voices verified.
ℹ tests 18
ℹ pass 18
ℹ fail 0
      Tests  716 passed (716)
      Tests  295 passed (295)
chromium: playback highlight in the next, undrawn system 245 ms after its bar began
Layout validation passed (chromium)
tab-bake: all 784 checks passed
PDF large score (chromium, 30 parts x 12 bars): export 17027 ms, 3 pages, longest timer gap 249 ms {"engraving":12,"annotating":158,"composing":249}, longest long task 126 ms; cancel latency startup 0 / mid-page 26 / between pages 14 ms
```

The reviewer’s 400 resampled windows reused the original ten rounds. The 27.8% simulated sham regression rate warns that multiple intervals can flag noise. It is not an independent estimate of future rejection rates. No discretionary reruns or relaxed thresholds. A later plan can specify how to confirm a rejection. The existing cover control checks opacity animations. Transient colour, filter or script changes between frames can escape it. The phone viewport runs in desktop Chromium. No production candidate or physical device was measured.

Lead can release this window and request a fresh review. Reserve a separate quiet host or window for one complete new run on the reviewed harness. Keep S48 open. For GBrain, a changed benchmark harness invalidates the old window even if the production dist and served assets match. The full report preserves the failed pair and both retries. No merge authorised.

---
## Original return before R1

The following evidence and CLI describe the reviewed head only. Use the R1 commands and report above for the corrected harness.

## Goal and scope

Calibrate the AC1 and AC5 comparison on identical code before any optimisation. The changes stay in `validation/component-load*`, `validation/component-pair*` and the two T5 handoffs. Both historical JSON files are unchanged. No production, motion, clocks, thresholds, consumers, ABC, 0034, ledger, dependencies, CI, release, merge or deployment changes. GBrain context from `projects/scoreflow-music-reader/component-load-0036`.

## Proof of done

**Calibration passed on `cc977a9453b92689233941ccfd3dc88aa0206892`.** Both arms used `723814c6a9265f28017a592328492d1e2aad6500`. The [full paired report](../../validation/component-pair-aa.json) contains ten valid matched rounds for each of six device/path combinations. It preserves 512 interactions, 480 accepted and 32 rejected solely for load. No correctness failures. All 12 end-time intervals contain 1. The wide same-instance tails leave considerable uncertainty. This is a calibration only. No production speedup has been measured.

| End time | A median / p95 ms | B median / p95 ms | Median B/A [95%] | p95 B/A [95%] |
|---|---:|---:|---:|---:|
| Desktop cold | 1226.75 / 1353.1 | 1236.4 / 1349.1 | 1.008 [0.985, 1.029] | 0.997 [0.890, 1.065] |
| Desktop keyed | 1155.5 / 1295.3 | 1168.85 / 1351.5 | 1.012 [0.989, 1.041] | 1.043 [0.962, 1.109] |
| Desktop same | 321.65 / 455.3 | 321.3 / 392.9 | 0.999 [0.898, 1.223] | 0.863 [0.852, 1.748] |
| Phone cold | 1233.7 / 1480.2 | 1245.65 / 1531.4 | 1.010 [0.977, 1.052] | 1.035 [0.768, 1.205] |
| Phone keyed | 1182.3 / 1634 | 1172.05 / 1557.4 | 0.991 [0.925, 1.037] | 0.953 [0.853, 1.126] |
| Phone same | 386.6 / 519.8 | 385.35 / 799.3 | 0.997 [0.841, 1.163] | 1.538 [0.876, 1.799] |

Each cell has 40 samples per arm. The zero-based pair indices with rejected attempts were 1 phone keyed (peak 0.991 per CPU), 3 desktop cold (0.780 then 0.779) and 8 desktop cold (0.951). The longest preflight lasted about 780 seconds. Accepted boundaries ranged from 0.2125 to 0.730 per CPU. One reserved run from 14:03:36 to 14:41:55 UTC on 17 December, WSL2 i7-9750H with 12 available CPUs, Chromium 153.0.8010.12, Node 26.12.0, React 19.3.0 and Vite 8.3.1. A separate Python replay reproduced all six end-time median and p95 ratios and intervals from the raw rows. It also checked rotation, order, attempts, clocks, ink and file digests.

### SHA-256 provenance

| Input or output | Digest |
|---|---|
| Browser evidence | `f6538b3255ad98033a6a3a75fea0668b9bf7e46bf7987bf58e24ed89e52093b9` |
| Paired report | `40bc252ea4d9fd44b63f3c3ae86ee3ce0e58d3746d4f982496edd346192bdfcb` |
| Harness archive | `78e96717db034feaeb05bb7d70b613d89905431c86ecb4be2ebe42b38174c2c6` |
| Harness files relative to validation | `6dcabea1b6652232ee3e4efc348e9ecd7a96f1312765c83233b2670c859f7f13` |
| Input archive | `51c3f0bc4a68bf4ba9c70536e2dbbc6d5b14619ed4bcead5129b9e0b191d9b54` |
| Input files | `3ee857dc736760b0aba08fad89dd9e6f91c34d3a66dc37997d680c1c6271292c` |
| Library dist | `4a6e34763852f281b19de7e76670dbea77df644d19e3cb83490442bd68b93756` |
| Vite bundle | `6c6e2c096215d85b1e05f9a3e1a2b05ae941f41803c33f3031e83b5271cc7e54` |
| All served files | `9518aa06083de7dbb76284270cfd9d7d4356bc41031d892367abc9c808bf318a` |
| Served JS | `6b7440156e9080e692dad2c1112438d60c75e600fbf42111ceef7a87c5482700` |

### Broken case and controls

The [browser evidence](../../validation/component-pair-controls.json) records the T1 scratch reproduction and T5 controls. The scratch runner used git metadata from the ack commit, whose only difference from T1 is the dispatch doc. It reported stable at 1886.6 ms and end at 1936 ms, 60.5 ms after cover insertion. The white veil still had 0.583375 opacity at end. The later pixel check passed at 0.802 ink. T5 delayed stability until cover opacity was zero in both runs, 145.6 and 176.6 ms after insertion. The final run recorded cover at 3546.4, stable at 3723, seek at 3756.7 and end at 3772.6 ms. Both post-clock pixel checks returned 0.802 ink.

Both smoke runs exercised Short, Triplets, Compound and Long on desktop 1280×820 and phone 390×844, on cold, keyed and same paths. Each verified the real second-note click, one expected seek, external tick, matching cursor and notehead pixels. Minimum recorded ink across the 512 paired interactions was 0.512. Both lifecycle and separate trace runs checked teardown. The negative controls caught the old B instead of C, an empty seek list, faint notation failing stability, zero ink under a static cover and an unexpected pre-clock JS request.

The [synthetic tests](../../validation/component-pair.test.mjs) on the same harness reject a 0.40 median with a 1.20 p95, extend a five-round regression and defer ambiguous results. Identical trials produce neither a win nor a regression. Corrupted trials, changed served bytes, unexplained retries, preflight expiry and retry exhaustion are covered. All 72 legacy order positions equal the archived T1 baseline.

## Decisions made

- [Runner](../../validation/component-pair.mjs) uses clean scratch archives of the library and its build inputs from each full SHA. It overlays only committed harness sources from the runner HEAD. The MusicXML generator is in the harness. Both arms run npm ci and the same production library build. A separate manifest records the sorted source and harness hashes, bundle files and versions before preflight. Each arm checks the assets served by the HTTP handler against the prepared bundle and its own prior hashes. The server records paths and hashes of JS, CSS, fonts and HTML. Browser Resource Timing and worker diagnostics stay outside the timed runs.
- [Scheduling](../../validation/component-pair-window.mjs) pairs the two arms for one device, path and round, alternating AB/BA and rotating the first song each round. Each cold song has a fresh Chromium process. Each warm sequence has its own page and primer. The legacy baseline keeps the exact T1 sequence. A preflight polls every 15 seconds for up to 15 minutes. Load above 0.75 per available CPU at either arm boundary rejects both arms, with two whole-pair retries at most. Any correctness failure stops collection. Replaying a window checks rejected attempts too.
- [Statistics](../../validation/component-pair-stats.mjs) use 10,000 whole-round draws with replacement, seed 0x00360005. Each draw keeps the four songs and both arms together. Percentile bounds are sorted ranks 250 and 9750. Report B/A for the median and nearest-rank p95, by path, viewport, clock and fixture. A sham target-size gain (median ratio ≤0.95 and upper bound below 1) or confirmed end-time regression (median or p95 lower bound above 1) invalidates calibration. A/A never awards AC2.
- The screen uses matched phone rounds throughout for regression checks and desktop target gains. An ambiguous median, unclear gain or apparent regression at five extends once to ten using all observations. A p95 interval crossing 1 remains inconclusive. T2 must also supply the separate busy replacement checks before advancing. Final decisions require ten rounds on each device and path, with upper limits of 0.50 for the median and 1 for p95. No candidate was run.
- The visibility guard checks document-wide opacity animations, including pseudo-elements ignored by hit testing, before accepting geometry and through interaction. The control starts a 120 ms white pointer-transparent fade over the first eligible system. The screenshot and per-note ink checks remain after end. This conservative check can wait on unrelated fades. It cannot date physical presentation or exclude every transient cover, such as script-driven changes between frames. Phone means a Chromium viewport at 390×844 on the same host, not a physical device.

For a later authorised comparison, the CLI takes `screen BASE_SHA CANDIDATE_SHA aa.json keyed` (or `visible`) or `final BASE_SHA CANDIDATE_SHA aa.json` after `node validation/component-pair.mjs`. Use full commit IDs and the same harness. Recalibrate if baseline inputs, harness or environment change. Exit 1 signals an execution or correctness failure. Exit 2 marks an invalid or inconclusive window or a deferred screen. Inspect the analysis status for decisions.

## Verify with

Use a clean checkout of the tested harness commit. Run expensive commands serially. Keep output outside the checkout. Run calibration only in a reserved project window.

```sh
npm ci
npx playwright-core install chromium
npm run check && npm run build && npm run test:manifest
node --test validation/component-load-calibration.test.mjs validation/component-pair.test.mjs
node validation/component-load.mjs fade
node validation/component-load.mjs smoke
node validation/component-load.mjs lifecycle
node validation/component-load.mjs trace
node validation/component-load.mjs round phone 2 same
npm run test:clock-embed && npm run test:playback-follow
npm run test:validation
node validation/component-pair.mjs aa 723814c6a9265f28017a592328492d1e2aad6500 > /tmp/t5-aa.json
```

Each control below must exit 1 with no completed trial.

```sh
node validation/component-load.mjs stale
node validation/component-load.mjs seek
node validation/component-load.mjs faint
node validation/component-load.mjs covered
node validation/component-load.mjs preload
```

For the broken T1 case, archive validation/component-load* from `723814c6a9265f28017a592328492d1e2aad6500` into scratch with the built T1 packages and node_modules. Use the covered mode without its permanent cover. In window.begin, immediately after the first truthy geometry() result append the same veil stylesheet as T5 fade, once, and record elapsed() as cover. Record getComputedStyle on .reader-area ::after opacity immediately before end. Keep the original stability and post-clock checks. The scratch runner used 5565 and read git metadata from the checkout. T5 fade exercises that case directly.

### Verification output

The initial verification on `1e8d3a35a10c5ecb22dd7776f90a45df8c8d0bd6` passed across runs. The full suite stopped at a 5 s timeout in document-keysig.test.ts:27. All 716 tests passed on the next package run. In the serial continuation the editor redraw check reached 1257 ms against 800 ms. Its isolated rerun passed at 131–247 ms. All other scripts passed. Retain S48. No timing budget changed.

During orch-deslop I removed duplicate schedule logic and a second tar listing, checked the legacy order against the archive and verified served bytes against the prepared manifest. On `cc977a9453b92689233941ccfd3dc88aa0206892` I repeated setup, all checks and controls. The second full suite reached the final PDF export, where the timer gap was 520 ms against 500 ms (201 ms on the first pass). A strict standalone npm run test:pdf rerun passed at 418 ms. All required checks passed across runs. Neither full-suite invocation passed uninterrupted.

```text
Result (23 files):
- 0 errors
- 0 warnings
- 0 hints
Demo build uses the library dist (worker chunks and Verovio files match) and ships its notices
GM manifest: 128 local packs, 16 icons and playable voices verified.
Sound packs: complete pack.json, generated core (19 FluidR3 sounds) and versions passed
ℹ tests 13
ℹ pass 13
ℹ fail 0
Tests  716 passed (716)
Tests  295 passed (295)
chromium: playback highlight in the next, undrawn system 51 ms after its bar began
Native and external clocks, host and internal scrolling, manual overrides, cancellation and reduced motion passed
Layout validation passed (chromium)
tab-bake: all 784 checks passed
PDF large score (chromium, 30 parts x 12 bars): export 29090 ms, 3 pages, longest timer gap 418 ms {"engraving":28,"annotating":245,"composing":418}, longest long task 253 ms; cancel latency startup 0 / mid-page 25 / between pages 15 ms
```

## Open questions and follow-ups

No open tooling question. Lead can release the exclusive window and request fresh independent review of this stack. Before T2, verify approval and green checks on the exact draft head. Preserve S48 and recheck the 0034 ownership reservation. For GBrain, the lead can record that all end-time intervals included 1 on the same build, with substantial uncertainty on both same-instance tails. Keep the preflight and paired checks for each future comparison.
