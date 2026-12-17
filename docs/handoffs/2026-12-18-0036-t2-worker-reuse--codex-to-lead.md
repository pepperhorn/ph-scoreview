# 0036-t2 — Idle Verovio worker reuse (Codex to lead)

**Partial checkpoint, 2026-12-18, timing r1.** Defer for lead decision. The keyed gain passed its screen. Same-instance median uncertainty exceeded the protection limit on both devices. Busy replacement timing exhausted the load retries. No further timing, push, PR or AC2 claim. The tested candidate remains at `350fa77a009f8113c192cb92065578c8b43967b1`. This checkpoint updates only the return.

- Branch `orch/0036-t2-worker-reuse` in `/home/shaun/.t3/worktrees/ph-vexflow-view/t3-50d828e1-8aca8dd6dd7d0a9f`, port 5562
- [Dispatch and ack](2026-12-18-0036-t2-worker-reuse--lead-to-codex.md) · [Ledger](https://github.com/pepperhorn/ph-scoreview/blob/c1bd15523383e9dc3e64698a4e163acbec812feb/docs/wip/LEDGER.md) · [Approved spec](https://github.com/pepperhorn/ph-scoreview/blob/c1bd15523383e9dc3e64698a4e163acbec812feb/docs/specs/0036-component-load.md) · [Plan T2](https://github.com/pepperhorn/ph-scoreview/blob/c1bd15523383e9dc3e64698a4e163acbec812feb/docs/plans/0036-component-load.md)
- Lead dispatch `c1bd15523383e9dc3e64698a4e163acbec812feb`, plan blob `d98108e7f670d24ea73eec667cdf0bd9ec599a41`, acknowledgement `2ae317a57fc9967fdc31c974cc5be0b774ec5042`
- [T5 return](2026-12-18-0036-t5-paired-load--codex-to-lead.md) · [#105 approval](https://github.com/pepperhorn/ph-scoreview/pull/105#pullrequestreview-6396853487) and three green checks verified at `30d8008c9149fa49d85b59e982689cb202d6e27e`, remote `orch/0036-t5-paired-load`. This is the stacked base for review and the future draft PR. Recheck before pushing.
- Production on T5 matches `be623b34c9e15a7d02fa0966e394492ef8528411`.

## Goal and scope

Reduce keyed end time while protecting cold, same-instance, busy import and busy layout. Changes stay in packages/pepperscore/src/lib/verovio-runtime.ts and verovio-warmup.test.ts, validation/component-reuse* and these two handoffs. T5 runner and fixtures, worker, protocol, components, CSS, APIs, dependencies, 0034, consumers, CI and ledger untouched. S48 stays open. No merge, publication or deployment.

## Decisions made

- Warmup catches module rejection without a reply. Use the approved conservative fallback. Require a successful request with measured heap before reuse. An error other than supersession disqualifies the generation even after later success. Never retry an unproven takeover.
- Remove the channel immediately. Preserve outstanding requests in the busy check, including a cancelled reader's work. Track layout through the asynchronous baseline lookup and prevent late layout or restart from reviving disposed work. Only a compatible direct open can take an idle worker before its microtask. Recycle on last close after 32 takeovers.
- The separate browser fixture resolves the T5 host's React root import through a wrapper on both arms. It can replace a large score during a real Verovio import or render. It retains T5's clock, interaction, geometry and ink checks. An observer queued when the channel count reaches zero checks that terminate ran before the disposal microtask while the designated request was outstanding. Production StrictMode wrapping does not exercise React's development-only double effect. The unit tests exercise repeated close/open directly.
- The memory fixture uses 198 distinct documents, with post-GC page and dedicated-worker JS heaps at positions 1, 16 and 32 in six generations. It infers baseline counts from acknowledged imports and releases and records WASM size and peak per generation.
- GBrain context from `projects/scoreflow-music-reader` and `projects/scoreflow-music-reader/component-load-0036`. For the lead to promote if verified, the configure message cannot establish a healthy module load.

## Proof of done

**Tested candidate** `716964f4fa48187028937107bae1c1f5beef20c4` against T5 above. OpenAI gpt-6.3-astra, WSL2, 12 available CPUs, Node 26.12.0, Chromium 153.0.8010.12, React 19.3.0 and Vite 8.3.1. The dispatch and earlier source checkpoint remain in branch history. Only the nine owned files changed in the stacked range.

**Evidence directory** `/home/shaun/.cache/pepperscore/0036/t2-checks-20261217T200548Z-SFmDRi8K`. All 160 entries passed `sha256sum -c SHA256SUMS`. The checksum file SHA-256 is `2ae99a6506b214db99509da082cb9286681cac195ce4e08c09d7f8e8bc54d67d`. The runs file records commands, UTC boundaries, load, revisions and exits. Stdout uses the .json suffix even for plain npm logs. Stderr uses .log. One-minute load at boundaries ranged from 1.73 to 22.32. These are functional runs under shared load. No threshold adjustments or performance estimates.

### Lifecycle and recovery — pass

- 24 focused tests passed on the final runtime, including failed configure and first-request module loads, URL changes before warming, A/B/C, 32 takeovers, busy close, cached-layout gaps, concurrent readers, error invalidation, heap threshold, crash and bounded retry. Seven observer tests rejected late termination and work which had already completed.
- Broken unit controls used a scratch archive of the candidate package src, package.json and vitest.config.ts. Run Vitest from that package with `run --no-cache --maxWorkers=1 --minWorkers=1 src/lib/verovio-warmup.test.ts`. Replacing only the runtime with T5 and selecting `-t 'reuses a proven idle'` failed at line 94, expected true to be false. Removing both `if (!current()) return;` guards from the candidate and selecting `-t 'ignores a stale'` failed both cases. The old reply supplied `{wrong:true}` and the old error rejected current work with `worker crashed`. See negative-base and negative-stale.
- Browser proof in B-proof2.json used identical observers on both builds. In the 1280×820 minimal reader, open Primer then key to Short, click the second note and tick the external clock. The harness checks title and measures, visible stable notation, correct seek, cursor, pixels and one subscription. T5 failed only the required idle assertion, moving from generation 1 to 2. The candidate stayed on generation 1. Same outcome with the StrictMode wrapper. Interrupt a 512-measure import and render separately. Both builds called terminate synchronously with the designated request still outstanding, then rendered the replacement in a new generation. Every page ended with zero browser workers, active workers, channels, subscriptions and audio contexts.
- The first proof on `4acaa176ad9b459b6160d0c9770c8967000995d9` saw one Playwright worker on each arm after the layout interruption despite synchronous termination. A-local-proof.json identified the late close as a Verovio target. The corrected fixture requires the original immediate termination check and waits for Chromium’s close event within the existing 15 s timeout before checking zero targets. Both archived proofs then passed.
- In a separate candidate archive with the same dist and the recorded strict-observe.mjs substituted for component-reuse-observe.mjs, `NODE_ENV=development node validation/component-reuse-browser.mjs proof` confirmed actual React effect replay. Initial StrictMode channel counts were 1,0,1. Replacement added 0,1,0,1, kept generation 2 and finished at zero. See dev-strict.json.
- Independent pinned traces recorded two Verovio workers on keyed T5 and one on keyed T2. Cold and same used one each on both. All ended at zero. Lifecycle passed interrupted mount, one invalid-input error then recovery, rapid changes, two readers, cursor on system 3 and only the two custom Verovio assets. Fade passed. Stale, seek, faint, covered and preload each exited 1 with zero completed trials for the intended reason on base, A and B.

### Retention — bounded worker state, total page plateau unproven

B-proof2.json contains 197 direct swaps across 198 distinct XML hashes and six worker targets. Each completed generation used 32 takeovers. Settled baselines never exceeded two, measured from acknowledged import and release messages. WASM remained 134,217,728 bytes per generation. At position 32, post-GC worker heap ranged from 9,350,048 to 9,352,100 bytes. Page heap rose from 5,208,652 to 5,929,596 bytes. V8 snapshot code grew by 676,212 bytes over those same endpoints. The last four snapshots each held 6,385 objects.

For the extended diagnostic, in a scratch archive of the tested candidate run npm ci and npm run build -w pepperscore, change only `const cycles = 6` to 15 in validation/component-reuse-browser.mjs, then run `node validation/component-reuse-browser.mjs memory`. The dist, bundle, delivered files and T5 source hashes matched B-proof2. All 495 documents were distinct. All 15 worker targets recycled or closed and the final counts were zero. Snapshots at position 32 always had one document, 1,278 DOM nodes and 189 listeners. Object count and size held at 6,385 and 178,004 bytes from generation 3 through 15. Worker heap stayed within a 3,036-byte band at that position. Post-GC page usage grew by 1,027,200 bytes from generation 1 to 15, while snapshot code grew by 949,272. Those measurements use different V8 accounting. They support bounded reader objects and worker retention but cannot rule out continuing total page growth. Review this limit before acceptance. Full position 1, 16 and 32 series are in extended-memory.json.

### Verification and integration

- Before orch-deslop, setup, check, build and manifest ran on 4acaa176. The full suite passed on `1fb62d3a316047098668a45ee9ffd9dceca5229c` with 733 PepperScore and 295 editor tests. The longer proof and pinned controls passed on `8a83a43744dc5869bc119d87fa7b50f5cc8afffa`. Changes between these revisions affected only the reuse browser fixture.
- Orch-deslop replaced manual browser close timers with an event wait and consolidated memory checkpoints. Review also found a second failed baseline import could consume the layout retry. Restricted that retry to layouts and added the regression test. Repeated setup, focused checks, build, manifest, local proof and full validation on 8a83a437 plus cleanup.patch. Verified that patch byte for byte against the resulting 716964f commit, then repeated archived proof, controls, trace, lifecycle and broken unit controls. Both full suite invocations passed uninterrupted. Both logged 28 Adobe-Identity-H warnings from PDF tools. Large PDF timer gaps were 221 and 198 ms.
- The full suite includes test:embed, test:clock-embed and test:large. Standalone checks also ran in separate scratch archives of main `28b5764f86f58063ab1e4f0b0f06a9a06604aa29` and that main with just the two T2 package files plus validation harnesses overlaid from 716964f. Later main `ce161c6e3b7920fb60d4756e29317f71f9c2910c` differed only in docs. Both passed install, check, build, focused unit, manifest, harmony, embed, clock-embed and large. Only stock main needed a retry. Its first harmony missing-pack test captured 10,769 of 11,025 samples, under the 98% requirement. The unchanged retry passed, and combined harmony and keyed proof passed first try. Preserve S48.

```text
0 errors, 0 warnings, 0 hints
Demo build uses the library dist (worker chunks and Verovio files match) and ships its notices
GM manifest: 128 local packs, 16 icons and playable voices verified.
Tests  734 passed (734)
Tests  295 passed (295)
chromium: playback highlight in the next, undrawn system 62 ms after its bar began
Layout validation passed (chromium)
tab-bake: all 784 checks passed
```

### Provenance

| SHA-256 | Digest |
|---|---|
| B-proof2.json | `4f007a918206e0930678aae05c8710a36272b6e01529269109fbb7d89e247e50` |
| extended-memory.json | `a988c9952baaa7d53887f0c169786b878e76d80a9f95fd2c7ce419283892a632` |
| 12 pinned T5 files | `4a7cd9780d7a607c2a92511c4a75bec6393f5a39c3e6b924e5efd476ec579da1` |
| Approved T5 harness archive | `a36b99c2ec2f0867dab035eb691a49e8102286d28da6789ddca99c56a6cd8920` |
| T2 observer files | `59738868b314908a105ac795354fc84a971d5e02919fe66092aa241a0739399f` |
| Candidate dist | `56526385924826153506cb5370a87318278720cb5764cf28d64cc8584cb77156` |

## Verify with

Use a clean checkout, separate output directory and serial commands. Record the full base and candidate SHAs. Recheck the remote tip and pinned harness before timing.

```sh
B=30d8008c9149fa49d85b59e982689cb202d6e27e
C=$(git rev-parse HEAD)
npm ci && npx playwright-core install chromium
npm run test -w pepperscore -- --run src/lib/verovio-warmup.test.ts
node --test validation/component-reuse-observe.test.mjs
npm run check && npm run build && npm run test:manifest && npm run test:validation
npm run test:embed && npm run test:clock-embed && npm run test:large
node validation/component-reuse.mjs proof "$B" "$C" > "$OUT/proof.json" 2> "$OUT/proof.log"
node validation/component-load.mjs lifecycle
node validation/component-load.mjs trace
node validation/component-load.mjs fade
```

Run `node validation/component-load.mjs MODE` separately for stale, seek, faint, covered and preload. Require exit 1 for the expected reason with zero trials. Preserve both arms' evidence. Check integration separately against current main per plan.

## Supplemental stock memory comparison

Scratch-only diagnostics on 350fa77 and stock 30d8008 used the same Chromium, observer, 495 distinct XML hashes, matching positions, page and worker GC, and 15 block-end snapshots as extended-memory.json. Stock asserted per-document churn. Both arms added the same Node audit and an unmount snapshot. No pinned harness changes. See `/home/shaun/.cache/pepperscore/0036/t2-memory-20261217T212109Z-VUV56Nuf/REPORT.md` and its 78-entry SHA256SUMS, digest `46fc5206f46767a077caf61e3146d7ca300f9c4544d6a78c01a55eb95970fa5f`.

- From block 3 to 15, page heap grew by 443,168 B on T5 and 440,320 B on T2. V8 code increased by 404,916 and 396,832 B respectively. Both retained flat object and closure sizes. Late page slopes over blocks 9–15 were +26,376 and +23,029 B per 33 documents. Native changes were +141,809 and −9,419 B. The earlier T2 run showed +58,165 B native. Browser timing entries and variable native allocations limit attribution. Page and snapshot accounting differ. No total page plateau or native improvement established.
- T2 worker heap was about 127 KB higher at block ends with two baselines versus one. Both kept 128 MiB WASM. All 990 stock and 510 T2 workers closed, including parsers. Each arm detached all 45 worker CDP sessions. No worker targets or live Playwright worker handles survived final collection.
- Both builds retained 1,278 DOM nodes after two, 33 and 495 documents. The two- and 33-document controls traced the first score and SVG through a document font listener and the last clicked SVG through the fixture context. The single-document control had 651 nodes. The 33- and 495-document runs both ended with 186 detached native nodes. These controls show shared retention and leave the cost of a large first reader unresolved. See ledger S52 and S53.

## Timing r1 — defer

Lead reservation `68b85f18a23d14af4a919763a7f041f8e3413c8b`. Verified the remote T5 tip, approval and three green checks, clean 350fa77, exact 12 pinned files, source archives and prior manifests. The first preflight script confused the library and harness archive digests. It stopped before timing. The corrected script verified each separately. The runner built both arms from archives and verified delivered assets. No concurrent local jobs by this agent.

Evidence in `/home/shaun/.cache/pepperscore/0036/t2-timing-r1-20261217T215631Z-erR1YlfZ`. All 30 entries verified. SHA256SUMS digest `fccdab505318e364e8b5467182d5318a88584a1674a10c474144aa92526d361e`. See runs, individual JSON reports and stderr logs, intervals.csv for both clocks and fixtures, and busy-partial.json for every busy attempt. The initial offline busy audit looked for delivered hashes on the build manifest. The corrected audit matched the full browser proof maps. No timing repeats.

Commands already run in sequence, with B set to the full T5 SHA, C to the full 350fa77 SHA and OUT to the new directory. Do not resume or pool this window.

```sh
node validation/component-pair.mjs aa "$B" > "$OUT/aa.json" 2> "$OUT/aa.log"
node validation/component-pair.mjs screen "$B" "$C" "$OUT/aa.json" keyed > "$OUT/screen.json" 2> "$OUT/screen.log"
node validation/component-reuse.mjs busy "$B" "$C" "$OUT/aa.json" "$OUT/screen.json" > "$OUT/busy.json" 2> "$OUT/busy.log"
```

**A/A calibrated, exit 0.** Ten rounds, 60 valid pairs on 60 attempts, 480 trials, no failures. All 12 end intervals included 1. Maximum arm boundary load per available CPU was 0.7042. Offline replay reproduced the stored analysis. SHA-256 `90813287d93351ddc42c3a1f76a29e668b20c32b13c9cc3d62c2d2d2775c6f90`.

**Keyed screen deferred, exit 2.** Five rounds extended once to ten. All 60 pairs completed on first attempt, 480 trials, no failures. Maximum arm boundary load per CPU was 0.7017. The analysis replay matched. SHA-256 `7f3ec2fb21d75e8b024f7e726ba1414b2580f0a14c70bed689988f44befcad13`. End times in ms, 40 per arm per row. Ratios use T2/T5 and 95% intervals from 10,000 paired whole-round draws.

| Path | Median T5 → T2 | Ratio [95%] | p95 T5 → T2 | Ratio [95%] |
|---|---:|---:|---:|---:|
| Desktop cold | 1263.30 → 1270.45 | 1.006 [0.979, 1.056] | 1451.5 → 1444.1 | 0.995 [0.945, 1.125] |
| Desktop keyed | 1143.65 → 696.75 | 0.609 [0.589, 0.624] | 1265.8 → 758.5 | 0.599 [0.566, 0.620] |
| Desktop same | 323.30 → 322.90 | 0.999 [0.817, 1.190] | 532.0 → 785.5 | 1.477 [0.857, 1.732] |
| Phone cold | 1276.65 → 1285.55 | 1.007 [0.948, 1.042] | 2059.2 → 1546.0 | 0.751 [0.562, 1.702] |
| Phone keyed | 1154.50 → 718.00 | 0.622 [0.601, 0.642] | 1404.3 → 763.9 | 0.544 [0.491, 0.625] |
| Phone same | 332.10 → 332.15 | 1.000 [0.969, 1.174] | 534.5 → 779.0 | 1.457 [0.678, 1.753] |

Desktop keyed median fell 39.1%. The runner investigated both phone cold and same after five rounds. The provisional phone cold p95 lower bound of 1.003 fell below 1 after extension. Both same-instance median upper bounds exceeded 1.10. The same-instance p95 point estimates increased, with intervals spanning 1. No confirmed regression at ten rounds. The plan requires deferral.

**Busy incomplete, exit 2.** The keyed screen was complete and valid despite its deferred decision. The busy runner verified its input hashes and analysis. Phone layout at zero-based round 3 exceeded 0.75 on all three attempts, with peaks of 1.1942, 0.8467 and 0.7650. The runner stopped. Eight of 23 attempts exceeded load. All 184 trials across those attempts passed immediate interruption checks and all 46 arm teardowns reached zero. SHA-256 `5b31fe11c1f141639894c15a291ed7a672dff5153606ce1bbf162d67e8cab1f1`.

Only 15 pairs passed load. Descriptive end times below use those pairs. No busy path reached five rounds, so the approved bootstrap yields no interval or protection decision.

| Busy path | n per arm | Median ms T5 → T2 | p95 ms T5 → T2 |
|---|---:|---:|---:|
| Desktop import | 16 | 1192.05 → 1224.75 | 1608.2 → 1604.3 |
| Desktop layout | 16 | 1006.45 → 936.25 | 1217.3 → 1107.1 |
| Phone import | 16 | 1320.50 → 1268.45 | 2053.7 → 1708.8 |
| Phone layout | 12 | 932.90 → 975.25 | 1178.9 → 1372.8 |

## Open decision

Preserve the candidate for lead review of same-instance variability and the incomplete busy protections. The timing reservation can end. Any new comparison needs a separately approved window and new calibration. No selective reruns, threshold changes, push or PR.
