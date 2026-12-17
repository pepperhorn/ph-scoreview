# Handoff 0036-t1 — PepperScore component load baseline (Codex to lead)

- 2026-12-17 · Return · Ledger 0036 · [Spec](../specs/0036-component-load.md) · [Plan T1](../plans/0036-component-load.md) · [Dispatch and ack](2026-12-17-0036-t1-component-load--lead-to-codex.md)
- Branch `orch/0036-t1-component-load` · worktree `/home/shaun/.t3/worktrees/ph-vexflow-view/t3-96243c47-1a8a24b63d99b80e` · loopback 5561
- Production base `be623b34c9e15a7d02fa0966e394492ef8528411` · dispatch `a7196e00979a0ef7c2a5658bcb07cb2ab378c4e0` · ack `687adad` · implementer OpenAI gpt-6.3-astra
- Outcome done for T1 · [Draft PR by head branch](https://github.com/pepperhorn/ph-scoreview/pulls?q=is%3Apr+head%3Aorch%2F0036-t1-component-load) · cleaned runner `36b7650671e0818ad1f93ff1e5fb2d3239f6019f` · evidence `1d6efd1739934e55e993419062625775a6a1b444`

## Goal and scope

Measure first mount and different-song changes through interaction. Only `validation/component-load*` and the two task handoffs changed. Production, 0034, consumers, package metadata, CI and assets stayed untouched. No new dependency, production flag, preload, deployment, publication or merge. GBrain context from `projects/scoreflow-music-reader`. The [dispatch](2026-12-17-0036-t1-component-load--lead-to-codex.md) contains the receiver acknowledgement. No open questions for measurement.

## Reproduction and decisions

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

Run the two intentional failures separately. Each must exit 1 for the named reason. Then run the unmodified default command above. No source edits to restore.

```sh
node validation/component-load.mjs stale
node validation/component-load.mjs seek
```

### AC1 and AC3 · Measurement contract

- The [runner](../../validation/component-load.mjs) bundles built package exports via Vite production build in memory. Static HTTP on loopback, uncompressed, one-hour cache, local Bravura and bundled Poppins. Headless Chromium, DPR 1, normal motion, default reveal, natural height, minimal chrome, external paused clock starting at −1, default audio, no private provider. The phone run changes viewport only.
- [Generated MusicXML](../../validation/component-load-fixtures.mjs) has one part, 120 BPM, rests, sharps and harmony. Measures/notes/harmonies are Short 4/17/5, Triplets 8/47/25, Compound 16/47/25 in 6/8 and Long 17/98/32. Each cold trial launches Chromium with a new profile. Each warm path starts a separate browser, fully exercises a five-bar primer and supplies four unseen scores in the same document. Only keyed changes replace the React key. Five desktop rounds rotate starting song. One phone round covers all four. No discarded warmup from the cold path.
- [Host](../../validation/component-load-host.js) times in-page `performance.now()` in ms. XML and React root exist at zero. Dynamic JS and CSS import starts after zero. `mount` precedes React render, `ready` records onReady, `svg` the first matching opening pitch pair on system 0, `visible` first nonzero visibility without loading UI. `stable` requires one correct title and measure count, one subscription/channel, Bravura loaded and selected, settled font set, finished opacity and transform, first SVG inside viewport and screen, visible noteheads with equal geometry on consecutive animation frames and an unobstructed hit target. These are DOM/frame observations. Pixel presentation time is unavailable.
- Playwright clicks the second note at its screen coordinates. `seek` checks exactly one callback at 0.25 or 0.5 s. The host emits a seek 10 ms into the note. `end` records the first observed matching highlight with a visible line through that note. `component` = end − mount. Both include automation turnaround and frame scheduling. A layout shift or duplicate callback through the following frame invalidates the trial. The clock then resets. Timeout 15 s. Failed sequences return nonzero and preserve the error and partial marks. Failures never enter the speed distribution.

### AC4 · Attribution and limits

The [diagnostic](../../validation/component-load-trace.mjs) runs outside the primary samples. It observes constructor, postMessage, replies, terminate, audio and Resource Timing. In [raw evidence](../../validation/component-load-baseline.json), worker events are [epoch ms, worker number, action, kind or reply id, request id or reply heap bytes]. Subtract the relevant phase start. Resource rows contain filename, epoch ms, duration, transfer and decoded bytes. A reused worker retains earlier entries. Server request paths distinguish actual fetches. Message intervals include queueing, structured clone, scheduling and any unfinished startup. The first Verovio import reply includes more than MusicXML conversion.

First diagnostic, Short, one observation per path. Ranges are ms from request. Each warm trial follows a complete Primer. Keep these separate from the uninstrumented distributions.

| Path | XML worker text to done | Verovio import | Probes | Render | Ready / stable / end |
|---|---|---|---|---|---|
| Cold | 68–131 | 133–578 | 590–690, 690–723 | 724–750 | 807 / 1354 / 1387 |
| Keyed | 12–53 | 53–443 | 446–563, 563–606 | 607–640 | 695 / 1221 / 1254 |
| Same | 2–35 | 35–48 | 51–104, 105–138 | 138–164 | 185 / 723 / 756 |

Cold started the Verovio worker at 64 ms, before XML parsing finished. The keyed update terminated worker 1 at 10 ms and configured its replacement at 11 ms. The browser fetched the 7,297,337-byte module again (32.8 ms versus 40.2 ms cold), with a cache hit on the 15,001-byte toolkit. Same kept worker 1 and fetched neither again. Each score had its own text import worker. Cold created two workers total, keyed including primer four, same including primer three. All terminated. The DOM checks observed one channel and one clock listener per primary reader, zero after unmount. No sound asset request or diagnostic AudioContext.

An independent fresh module worker imports the same files in parallel and awaits the WASM factory. First replay measured 117 ms for dynamic imports including a 35 ms module resource interval, then 182 ms for the factory. Dynamic import includes transfer, parse, compile and evaluation. The remainder cannot be assigned to evaluation alone. Factory time includes setup and WASM work. This replay omits the toolkit constructor and actual score operations. Never add these numbers to the live worker intervals.

The [lifecycle diagnostic](../../validation/component-load-lifecycle.js) interrupts a mount, recovers from one invalid XML error, requests Short → Triplets → Compound a frame apart and gets only Compound ready. A concurrent Long shows a different opening note. A host tick at 22.51 s targets Compound's last bar. Scroll into view exposes the cursor on system index 3 with none on Long. Closing Long leaves one channel. Only the custom Verovio paths served modules here. This checks a shared custom base in a fresh document. Independent concurrent URLs remain untested. Base selection is page-wide. Changing the base across worker takeover still needs a regression test.

Repeat Short diagnostics confirmed replacement (stop 16 ms, configure 18 ms) and another module transfer, versus no replacement in place. Verovio import request-to-reply was 470 / 551 / 30 ms cold / keyed / same. Replay imports took 127 ms, factory 220 ms. Traced end times across the two runs were 1387–1716 / 1254–1567 / 756–956 ms. Compare with the uninstrumented Short rows below. One trace per path per run cannot estimate tracing overhead.

Across 16 further in-place changes with distinct titles, the first diagnostic measured page JS heap after GC at 3.94, 4.22, 4.26 and 4.27 MB (every four scores). Repeat ended at 4.27 MB too. The worker's reported WASM peak stayed at 128 MiB. Growth slowed but did not reach zero. The trace itself retains events. These short runs cannot exclude a leak, measure total process memory or prove long-run heap recycling.

### AC2 and AC5 · Baseline only

[Raw trials, fixture SHA-256, resource timings, order, failures, controls and traces](../../validation/component-load-baseline.json). Node 26.12.0, React 19.3.0, Vite 8.3.1, Chromium 153.0.8010.12, WSL2 i7-9750H, 12 logical CPUs. Both runs used production from the pinned base. Both record HEAD `09dbb5c5f154d8f9f54d10e1e9f134783506a167`. Repeat includes the then-uncommitted runner cleanup (blob `b9366e7aa83c9123c0b6750fb02ad1fbea7ab71c`). Browser code and fixtures match. No trials excluded. 72 valid per run, zero failed. No optimised candidate exists, so improvement and regression against a candidate remain unmeasured.

Times in ms. Each pair is median / nearest-rank p95. Even medians average the two central observations. Budgets halve each end-to-end median, with p95 capped at the corresponding measured p95. Repeat deltas describe variation on unchanged production. They do not measure a change in product speed.

| Viewport and path | n per run | First | Repeat | Median drift | 50% budget first / repeat |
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

### Follow-ups for the lead

1. **Keyed, high confidence in the cause, medium in the saving.** Review same-turn channel takeover in `packages/pepperscore/src/lib/verovio-runtime.ts` (open/close, lines 225–240) and `src/components/PepperScore.tsx` (mount, lines 499–504). Short keyed minus in-place Verovio import waits were about 377 and 521 ms. This bounds an opportunity on those trials only. It cannot explain the entire keyed budget and cannot help a fresh process. Require independent cross-vendor plan review before changing lifetime or concurrency. Preserve real final-close termination, cancellation, URL changes, simultaneous readers, worker failure and memory recycling. Extend `src/lib/verovio-warmup.test.ts`.
2. **Cold, medium confidence.** Profile `src/lib/verovio.worker.ts` lines 48–78 and `src/lib/render.ts` lines 555–582. The two cold Short probes took about 133 and 284 ms together. Test skipping an unnecessary natural-width probe only when overflow can be proved, with exact layout parity. A single probe saving is bounded by its measured time. Module import and factory together took about 300–347 ms in replay. Local transfer alone took tens of ms. Startup already overlaps the XML worker, so pulling XML parsing earlier or hiding a preload cannot close an 859 ms gap. No cold mechanism here yet demonstrates 50%.
3. **Same instance, medium confidence.** Measure one-pass fitting and tiny-score import overhead in `src/lib/render.ts` and `src/lib/import.ts`. The Short text worker took 33–46 ms in place and both probes together 86–215 ms. These overlap other work or include necessary layout. Small CPU savings may also change the reveal duration. In `src/styles.css` lines 64–66 the 160 ms fade-out delays the scale reset and the reveal uses a 500 ms transform. First-run in-place visible-to-stable ranged from 79 to 527 ms, consistent with interrupted transitions. Cold and keyed medians were about 517 ms. Preserve motion and measure through the finish. Even the repeat same-instance half-budget falls below a full 500 ms transform. Test whether earlier correct drawing shortens the actual transition before considering any design change.

## Return and verification output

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

For GBrain, the lead can record the keyed refetch, variable reveal time and S48 evidence after review. No ABC import change.
