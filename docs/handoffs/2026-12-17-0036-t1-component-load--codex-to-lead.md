# Handoff 0036-t1 — PepperScore component load baseline (Codex to lead)

- 2026-12-17 · Return · Ledger 0036 · [Spec](../specs/0036-component-load.md) · [Plan T1](../plans/0036-component-load.md) · [Dispatch and ack](2026-12-17-0036-t1-component-load--lead-to-codex.md)
- Branch `orch/0036-t1-component-load` · worktree `/home/shaun/.t3/worktrees/ph-vexflow-view/t3-96243c47-1a8a24b63d99b80e` · loopback 5561
- Production base `be623b34c9e15a7d02fa0966e394492ef8528411` · dispatch `a7196e00979a0ef7c2a5658bcb07cb2ab378c4e0` · ack `687adad` · implementer OpenAI gpt-6.3-astra
- T1 R1 corrections complete, awaiting review · [Draft PR #104](https://github.com/pepperhorn/ph-scoreview/pull/104) · historical runner `36b7650671e0818ad1f93ff1e5fb2d3239f6019f` · evidence `1d6efd1739934e55e993419062625775a6a1b444`

## Goal and scope

Measure first mount and different-song changes through interaction. Only `validation/component-load*` and the two task handoffs changed. Production, 0034, consumers, package metadata, CI and assets stayed untouched. No new dependency, production flag, preload, deployment, publication or merge. GBrain context from `projects/scoreflow-music-reader`. The [dispatch](2026-12-17-0036-t1-component-load--lead-to-codex.md) contains the receiver acknowledgement. No open questions for measurement.

## Review correction R1

[PR #104](https://github.com/pepperhorn/ph-scoreview/pull/104) · [Review 6390767456](https://github.com/pepperhorn/ph-scoreview/pull/104#pullrequestreview-6390767456) · [Lead dispositions](https://github.com/pepperhorn/ph-scoreview/blob/8f34fded4fd9013d3d7ecbd0a868616b297ac771/docs/wip/LEDGER.md) · [Revised plan](https://github.com/pepperhorn/ph-scoreview/blob/8f34fded4fd9013d3d7ecbd0a868616b297ac771/docs/plans/0036-component-load.md) (blob `d98108e7f670d24ea73eec667cdf0bd9ec599a41`). Reviewed head `74f998a2f81201e72f8acd7bb3e6c27de23504d8`. All four findings accepted. T1 measures correctness and tests calibration only. **No acceptance comparison or speed claim.** The original 144 samples and illustrative budgets below are historical diagnostics. Their visibility guard was unsound.

### Controls and results

1. **Visible notation (AC3).** On the reviewed head a local cold Short reproduction added `.score-stage{opacity:.03!important}` or a white fixed full-screen `.reader-area::after` with pointer events disabled. Both exited 0 with end at 2275.9 and 1954.8 ms. The corrected host requires full opacity and settled motion along each notehead's ancestor chain. After end and cursor reset, Chromium captures the viewport. A canvas checks actual dark ink inside **each** first-system notehead and light pixels around it. Thresholds are 35% ink (all RGB channels below 150) and 10% light (all above 210 in the box plus a 2 px border). These bounds target the default palette and DPR 1. The screenshot and decoding are outside both clocks. A failed check disqualifies the trial. Static faint notation timed out before stability. A white cover returned zero ink even after a working click. Pixel evidence is a postcondition and cannot date physical presentation or exclude every transient overlay.
2. **False win (AC1, AC5).** Reversing the historical runs gives a same-instance median ratio of 0.488 and p95 ratio of 0.852 on identical production. Even the four fixture medians give 0.420, 0.436, 0.484 and 0.476. The [tests](../../validation/component-load-calibration.test.mjs) reject this unpaired archive. The [calibration](../../validation/component-load-calibration.mjs) requires five interleaved desktop rounds on one verified build, each with four matched fixtures per arm per path. Order alternates AB/BA. A fresh library rebuild must reproduce the input dist hash. A dirty checkout, incomplete or failed trials, mismatched arm order, fixture order or served JS, or load above 0.75 per available CPU invalidates calibration. T1 uses a conservative diagnostic band of 0.90–1.10 for **both** same-build median and p95 ratios on every path. This is an implementation choice for rejecting noisy windows. It does not replace T5 uncertainty analysis or change AC2. Exit 2 marks invalid calibration, 1 marks a correctness or execution failure. Only matched ratios under the later approved comparison protocol can count.
3. **Cache and worker attribution (AC4).** The [profile diagnostic](../../validation/component-load.mjs) runs keyed Primer → Short → Triplets with identical server headers and no compression. It compares a fresh ephemeral context against a fresh temporary on-disk Chromium profile. In each of two runs the ephemeral profile requested the 7,297,337-byte module three times and the on-disk profile once. Each created three Verovio workers and terminated them all. The first implementation called a browser method on a persistent context and stopped before measuring that profile. The fix uses its initial page. This diagnostic counts requests and worker starts only. A repeated transfer depends on browser cache conditions. Worker replacement and startup persist even on a module cache hit.
4. **Cold JavaScript guard (AC1).** On the old runner a completed import of the emitted reader JS immediately before the guard passed with mount 8.8 ms. The corrected guard permits only the HTML, emitted host entry and Rolldown runtime before the clock. It rejects reader code bundled into those chunks. The preload control performs the real dynamic reader import and fails before the trial. The old stale-score and missing-seek controls still fail independently.

### Corrected validation

After the setup and build in Reproduction, run these additional checks serially. Run each intentional failure separately. Keep output outside the checkout. A/A is a null test, never an A/B result. All positive runs retain normal motion, the 15 s timeout and the original click and host-tick checks.

```sh
node --test validation/component-load-calibration.test.mjs
node validation/component-load.mjs faint
node validation/component-load.mjs covered
node validation/component-load.mjs preload
node validation/component-load.mjs profiles > /tmp/profiles.json
node validation/component-load.mjs aa > /tmp/aa.json
```

[Corrected evidence](../../validation/component-load-r1.json) records SHA-256 of the sorted path and byte hashes for the harness, built dist and Vite output, plus per-file and aggregate served JS hashes. `dirty` records porcelain status. The ordinary baseline fingerprints the existing build. A/A additionally rebuilds it and checks for stale output. Cold, keyed and same paths in that order use fresh ephemeral profiles except the explicit on-disk diagnostic. The recorded arm loads are one-minute load divided by available logical CPUs. T5 owns automated quiet-window scheduling, rotation, retries, statistical intervals and real A/B comparisons.

The two baseline runs completed 72/72 trials each. Each run included five trials per fixture and path on desktop, then one per fixture and path at phone size. Minimum ink was 51.2% in both runs. Phone results describe a resized Chromium viewport only. End times in ms show median / nearest-rank p95. No samples were removed.

| Viewport and path | First | After cleanup |
|---|---:|---:|
| Desktop cold | 1672.15 / 1973.9 | 1467.55 / 1780 |
| Desktop keyed | 1432.7 / 1819.9 | 1321.65 / 1540.2 |
| Desktop same | 519.35 / 881.9 | 394.1 / 804.4 |
| Phone cold | 1560.8 / 1947.5 | 1729.2 / 1776.9 |
| Phone keyed | 1415.6 / 1839.5 | 1268.3 / 1624.4 |
| Phone same | 427.05 / 520 | 295.6 / 399.3 |

The first baseline started at one-minute load 12.90 and ended at 10.24 across 12 available CPUs. The repeat went from 7.93 to 7.29. Neither sequential baseline can serve as a comparison arm. The first ran clean at `68ef81c47a48ef1c23780ce9aca5059c94c6b274`. The profile correction at `b1575e75c5f6bbc1686af5902caa320aa42b5e3e` preceded the first clean A/A. The second baseline records that HEAD plus three modified harness files. Their hash matches the final clean A/A at `39244f91bd5909a4e491b27c8107fd513887af72`. The full dist digest was `4a6e34763852f281b19de7e76670dbea77df644d19e3cb83490442bd68b93756` throughout. Cleanup changed the host bundle. The final harness digest is `2bf3b9d70dbfa8341d4e90e56f817feda70f6313a06383ff6146bee1c6e187fc` and the served JS digest is `91d7c4a01cde68829eadf30cbdb88eb97d6c0cf6c0b794e4e866530026959275`.

A/A ratios below are B/A median and p95 for the same code, 20 desktop observations per path per arm. Both runs completed 120/120 interactions with identical served JS across arms within each run. Both windows were rejected. Recomputing from the saved rows reproduced both calibration decisions and all baseline path summaries.

| A/A | Cold | Keyed | Same | Result |
|---|---|---|---|---|
| First | 0.968 / 0.812 | 1.068 / 0.964 | 1.009 / 0.870 | Exit 2. Load reached 0.812 per CPU, cold and same p95 drifted. |
| After cleanup | 1.040 / 0.874 | 0.990 / 0.820 | 1.031 / 1.082 | Exit 2. Load reached 1.177 per CPU, cold and keyed p95 drifted. |

### Proof of done and remaining limits

- Ran setup, check, build, manifest, baseline, lifecycle, separate traces, clock embed, playback follow, profiles, controls and validation serially. The first full validation command stopped with exit 143 at editor browser. All remaining scripts passed on a serial restart from that script. Large-score next-system lag was 41 ms.
- During orch-deslop I shared the round order logic and tightened early resource and count checks. I then repeated verification. The complete `npm run test:validation` passed in one run, including 716 PepperScore tests, 295 editor tests, 103 ms large-score lag against 500 ms, and PDF export. No thresholds changed. All three calibration tests passed. Both corrected runs rejected all five controls with exit 1. The stale control saw B instead of C and seek returned an empty callback list. Both lifecycle and trace passes completed with teardown.
- T1 uses fixed path order. Paired observations share machine conditions and within-arm warm state. T5 must establish a quiet matched comparison with the reviewed harness and statistical controls before evaluating any candidate. There is no approved speed result. No change to production, consumers or the archived data.

## Reproduction and decisions

The following commands and clock definitions also apply to R1. Use the additional R1 controls above. The remaining original results are retained only to explain the review findings.

Run from the root, serially. The default command writes JSON to stdout and progress to stderr. Use a quiet machine and the same Node, browser, build and harness for comparison.

```sh
npm ci
npx playwright-core install chromium
npm run check && npm run build && npm run test:manifest
node validation/component-load.mjs lifecycle
node validation/component-load.mjs trace > /tmp/trace.json
node validation/component-load.mjs > /tmp/baseline.json
npm run test:clock-embed && npm run test:playback-follow && npm run test:validation
git diff --exit-code be623b34c9e15a7d02fa0966e394492ef8528411 -- packages apps package.json package-lock.json
git diff --stat main...HEAD
```

Run the two original intentional failures separately. Each must exit 1 for the named reason. Then run the unmodified default command above. No source edits to restore.

```sh
node validation/component-load.mjs stale
node validation/component-load.mjs seek
```

### AC1 and AC3 · Measurement contract

- The [runner](../../validation/component-load.mjs) bundles built package exports via Vite production build in memory. Static HTTP on loopback, uncompressed, one-hour cache, local Bravura and bundled Poppins. Headless Chromium, DPR 1, normal motion, default reveal, natural height, minimal chrome, external paused clock starting at −1, default audio, no private provider. The phone run changes viewport only.
- [Generated MusicXML](../../validation/component-load-fixtures.mjs) has one part, 120 BPM, rests, sharps and harmony. Measures/notes/harmonies are Short 4/17/5, Triplets 8/47/25, Compound 16/47/25 in 6/8 and Long 17/98/32. Each cold trial launches Chromium with a new profile. Each warm path starts a separate browser, fully exercises a five-bar primer and supplies four unseen scores in the same document. Only keyed changes replace the React key. Five desktop rounds rotate starting song. One phone round covers all four. No discarded warmup from the cold path.
- [Host](../../validation/component-load-host.js) times in-page `performance.now()` in ms. XML and React root exist at zero. Dynamic JS and CSS import starts after zero. `mount` precedes React render, `ready` records onReady, `svg` the first matching opening pitch pair on system 0, `visible` first nonzero visibility without loading UI. `stable` requires one correct title and measure count, one subscription/channel, Bravura loaded and selected, settled font set, finished opacity and transform, first SVG inside viewport and screen, visible noteheads with equal geometry on consecutive animation frames and an unobstructed hit target. These are DOM/frame observations. Pixel presentation time is unavailable.
- Playwright clicks the second note at its screen coordinates. `seek` checks exactly one callback at 0.25 or 0.5 s. The host emits a seek 10 ms into the note. `end` records the first observed matching highlight with a visible line through that note. `component` = end − mount. Both include automation turnaround and frame scheduling. A layout shift or duplicate callback through the following frame invalidates the trial. The clock then resets. Timeout 15 s. Failed sequences return nonzero and preserve the error and partial marks. Failures never enter the speed distribution.

## Historical evidence only · Before R1

### AC4 · Attribution and limits

The [diagnostic](../../validation/component-load-trace.mjs) runs outside the primary samples. It observes constructor, postMessage, replies, terminate, audio and Resource Timing. In [raw evidence](../../validation/component-load-baseline.json), worker events are [epoch ms, worker number, action, kind or reply id, request id or reply heap bytes]. Subtract the relevant phase start. Resource rows contain filename, epoch ms, duration, transfer and decoded bytes. A reused worker retains earlier entries. Server request paths distinguish actual fetches. Message intervals include queueing, structured clone, scheduling and any unfinished startup. The first Verovio import reply includes more than MusicXML conversion.

First diagnostic, Short, one observation per path. Ranges are ms from request. Each warm trial follows a complete Primer. Keep these separate from the uninstrumented distributions.

| Path | XML worker text to done | Verovio import | Probes | Render | Ready / stable / end |
|---|---|---|---|---|---|
| Cold | 68–131 | 133–578 | 590–690, 690–723 | 724–750 | 807 / 1354 / 1387 |
| Keyed | 12–53 | 53–443 | 446–563, 563–606 | 607–640 | 695 / 1221 / 1254 |
| Same | 2–35 | 35–48 | 51–104, 105–138 | 138–164 | 185 / 723 / 756 |

Cold started the Verovio worker at 64 ms, before XML parsing finished. The keyed update terminated worker 1 at 10 ms and configured its replacement at 11 ms. In this ephemeral profile Chromium fetched the 7,297,337-byte module again (32.8 ms versus 40.2 ms cold), with a cache hit on the 15,001-byte toolkit. Same kept worker 1 and fetched neither again. Each score had its own text import worker. Cold created two workers total, keyed including primer four, same including primer three. All terminated. The DOM checks observed one channel and one clock listener per primary reader, zero after unmount. No sound asset request or diagnostic AudioContext.

An independent fresh module worker imports the same files in parallel and awaits the WASM factory. First replay measured 117 ms for dynamic imports including a 35 ms module resource interval, then 182 ms for the factory. Dynamic import includes transfer, parse, compile and evaluation. The remainder cannot be assigned to evaluation alone. Factory time includes setup and WASM work. This replay omits the toolkit constructor and actual score operations. Never add these numbers to the live worker intervals.

The [lifecycle diagnostic](../../validation/component-load-lifecycle.js) interrupts a mount, recovers from one invalid XML error, requests Short → Triplets → Compound a frame apart and gets only Compound ready. A concurrent Long shows a different opening note. A host tick at 22.51 s targets Compound's last bar. Scroll into view exposes the cursor on system index 3 with none on Long. Closing Long leaves one channel. Only the custom Verovio paths served modules here. This checks a shared custom base in a fresh document. Independent concurrent URLs remain untested. Base selection is page-wide. Changing the base across worker takeover still needs a regression test.

Repeat ephemeral-profile Short diagnostics confirmed replacement (stop 16 ms, configure 18 ms) and another module transfer, versus no replacement in place. Verovio import request-to-reply was 470 / 551 / 30 ms cold / keyed / same. Replay imports took 127 ms, factory 220 ms. Traced end times across the two runs were 1387–1716 / 1254–1567 / 756–956 ms. Compare with the uninstrumented Short rows below. One trace per path per run cannot estimate tracing overhead.

Across 16 further in-place changes with distinct titles, the first diagnostic measured page JS heap after GC at 3.94, 4.22, 4.26 and 4.27 MB (every four scores). Repeat ended at 4.27 MB too. The worker's reported WASM peak stayed at 128 MiB. Growth slowed but did not reach zero. The trace itself retains events. These short runs cannot exclude a leak, measure total process memory or prove long-run heap recycling.

### AC2 and AC5 · Superseded diagnostic baseline

[Raw trials, fixture SHA-256, resource timings, order, failures, controls and traces](../../validation/component-load-baseline.json). Node 26.12.0, React 19.3.0, Vite 8.3.1, Chromium 153.0.8010.12, WSL2 i7-9750H, 12 logical CPUs. Both runs used production from the pinned base. Both record HEAD `09dbb5c5f154d8f9f54d10e1e9f134783506a167`. Repeat includes the then-uncommitted runner cleanup (blob `b9366e7aa83c9123c0b6750fb02ad1fbea7ab71c`). Browser code and fixtures match. No trials excluded. 72 passed the original checks per run. Those checks missed the visibility and preload failures above. No optimised candidate exists, so improvement and regression against a candidate remain unmeasured.

Times in ms. Each pair is median / nearest-rank p95. Even medians average the two central observations. The illustrative half-medians have no acceptance role. Only a valid matched comparison can establish the median ratio and p95 result. Repeat deltas describe variation on unchanged production. They do not measure a change in product speed.

| Viewport and path | n per run | First | Repeat | Median drift | Illustrative half-median first / repeat |
|---|---:|---:|---:|---:|---:|
| 1280×820 cold | 20 | 1718.4 / 2796.7 | 2087.35 / 2892.7 | +21.5% | 859.2 / 1043.675 |
| Keyed | 20 | 1330.4 / 2275.5 | 1902.25 / 2346.8 | +43.0% | 665.2 / 951.125 |
| Same | 20 | 463.7 / 980.2 | 950.75 / 1150.2 | +105.0% | 231.85 / 475.375 |
| 390×844 cold | 4 | 2513.15 / 2817.1 | 2028.65 / 2132.3 | −19.3% | 1256.575 / 1014.325 |
| Keyed | 4 | 2332.5 / 3350.4 | 2184.25 / 2565.9 | −6.4% | 1166.25 / 1092.125 |
| Same | 4 | 1212.2 / 1604.1 | 1016.95 / 1226.7 | −16.1% | 606.1 / 508.475 |

Component-only desktop cold was 1663.55 / 2720.8 then 2011.65 / 2794.9. Warm component and end clocks agreed within 0.1 ms. On desktop the median onReady times were 1116 / 764 / 180 ms then 1486 / 1290 / 348 ms in cold / keyed / same order. Click and cursor confirmation after stability added about 33 ms on each path.

Desktop by fixture, five trials per cell. Parentheses show repeat median drift. Here p95 is the maximum. The JSON summary includes the phone's single observations per fixture. That sample cannot detect phone regressions reliably.

| Path | Short | Triplets | Compound | Long |
|---|---|---|---|---|
| Cold first | 1722 / 2382 | 1502 / 2074 | 1715 / 2797 | 1766 / 3304 |
| Cold repeat | 2055 / 2315 (+19%) | 1931 / 2556 (+29%) | 2120 / 2893 (+24%) | 2455 / 3597 (+39%) |
| Keyed first | 1247 / 1924 | 1130 / 2012 | 1330 / 2276 | 1446 / 2729 |
| Keyed repeat | 1938 / 2406 (+55%) | 1713 / 2153 (+52%) | 1812 / 1959 (+36%) | 2076 / 2347 (+44%) |
| Same first | 388 / 930 | 397 / 877 | 464 / 964 | 529 / 1044 |
| Same repeat | 923 / 1034 (+138%) | 912 / 959 (+129%) | 958 / 1143 (+106%) | 1113 / 1311 (+110%) |

The machine was shared. One-minute load rose from 5.96 to 18.24 on the first run and ended at 17.56 on repeat. First-run desktop round medians spanned 1346–2589 / 1205–1976 / 297–932 ms. That spread and the repeat deltas matter more than decimal precision. Each warm sequence shares state and scheduling conditions, so observations are correlated. Use matched interleaved runs on a quiet host for any decision. Re-run the controls on both revisions, reverse the order between rounds, keep all failures and compare each fixture and viewport separately.

### Historical hypotheses for the lead · Subject to the revised plan

1. **Keyed, high confidence in worker replacement across profiles, uncertain savings.** Review same-turn channel takeover in `packages/pepperscore/src/lib/verovio-runtime.ts` (open/close, lines 225–240) and `src/components/PepperScore.tsx` (mount, lines 499–504). Short keyed minus in-place Verovio import waits were about 377 and 521 ms. This bounds an opportunity on those trials only. It cannot explain the entire keyed budget and cannot help a fresh process. Require independent cross-vendor plan review before changing lifetime or concurrency. Preserve real final-close termination, cancellation, URL changes, simultaneous readers, worker failure and memory recycling. Extend `src/lib/verovio-warmup.test.ts`.
2. **Cold, medium confidence.** Profile `src/lib/verovio.worker.ts` lines 48–78 and `src/lib/render.ts` lines 555–582. The two cold Short probes took about 133 and 284 ms together. Test skipping an unnecessary natural-width probe only when overflow can be proved, with exact layout parity. A single probe saving is bounded by its measured time. Module import and factory together took about 300–347 ms in replay. Local transfer alone took tens of ms. Startup already overlaps the XML worker, so pulling XML parsing earlier or hiding a preload does not establish any reduction in the measured interval. No cold mechanism here yet demonstrates 50%.
3. **Same instance, medium confidence.** Measure one-pass fitting and tiny-score import overhead in `src/lib/render.ts` and `src/lib/import.ts`. The Short text worker took 33–46 ms in place and both probes together 86–215 ms. These overlap other work or include necessary layout. Small CPU savings may also change the reveal duration. In `src/styles.css` lines 64–66 the 160 ms fade-out delays the scale reset and the reveal uses a 500 ms transform. First-run in-place visible-to-stable ranged from 79 to 527 ms, consistent with interrupted transitions. Cold and keyed medians were about 517 ms. Preserve motion and measure through the finish. Even the repeat same-instance half-budget falls below a full 500 ms transform. Test whether earlier correct drawing shortens the actual transition before considering any design change.

## Historical verification output · Before R1

- **Controls** — Both runs of `stale` retained the primer SVG and reported Short ready at 0 ms. Both exited 1 with `no stable requested notation, expected C, saw B`. Both `seek` runs suppressed delivery at the host boundary after a real click. Both exited 1 with `missing, duplicate or wrong seek: []`. Ready came at 134.7 / 120.3 ms. The restored runs passed all 144 interactions. An earlier development smoke caught a 0.6 s onset instead of 0.5 s. Putting the tempo inside a MusicXML direction corrected the input before collecting either baseline.
- **orch-deslop** — Removed a single-use Git wrapper and duplicate load reading. Restricted the artificial 2 s timeout to the stale control so a slow seek test still checks callback delivery. Reinstalled dependencies and Chromium, reran all commands without budget changes. The first full suite passed. Every constituent also passed after cleanup across runs, with the timing failures below.
- **S48 and other misses** — Large-score next-system lag was 61 ms on the initial full pass. The post-cleanup full suite stopped at `validation/large-score.mjs:169` (667 ms against 500). The isolated `npm run test:large` passed at 45 ms. A second full retry timed out at `validation/reader.mjs:1571` waiting 30 s for the Endless scrollbar fixture. The reader passed on the earlier runs and on a strict rerun. Ran each remaining script in order, starting with `test:reader` through `test:pdf`. All passed except `test:large` at 1458 ms. Another isolated run missed at 643 ms. After a three-minute pause the final isolated run passed at 364 ms. No threshold or product changes. The correlations with host pressure do not establish causality. Retain S48.

```text
Result (23 files):
- 0 errors
- 0 warnings
- 0 hints
Demo build uses the library dist (worker chunks and Verovio files match) and ships its notices
GM manifest: 128 local packs, 16 icons and playable voices verified.
Sound packs: complete pack.json, generated core (19 FluidR3 sounds) and versions passed
Tests  716 passed (716)
Tests  295 passed (295)
chromium: endless with scrollbars passed
chromium: playback highlight in the next, undrawn system 364 ms after its bar began
Native and external clocks, host and internal scrolling, manual overrides, cancellation and reduced motion passed
Layout validation passed (chromium)
tab-bake: all 784 checks passed
PDF page model spike passed (chromium): A4 4 lines; A3 4; 2 pages for 80 bars.
```

For GBrain, the lead can record that worker replacement persisted across profiles while transfer counts depended on the cache. Retain the variable reveal and S48 evidence. No ABC import change.
