# Handoff: 0034-t9 — Accompaniment TAB (Codex → lead)

- **Date:** 2026-12-20
- **Type:** return · Kind ui · Risk high
- **Ledger:** 0034 · **Spec:** [Accompaniment TAB](../specs/0034-timed-harmony.md#accompaniment-tab) · **Plan:** [T9](../plans/0034-timed-harmony.md#t9--accompaniment-tab)
- **Branch:** `orch/0034-t9-chords-tab` · **Worktree:** created by T3
- **PR:** [#114](https://github.com/pepperhorn/ph-scoreview/pull/114), draft against `main`
- **Comparison base:** `23998049ff2c6fe83ef40ad38f72ac98f31f507a` · **Approved amendment:** `b6c27b13`
- **Port:** 5549 for the round 1 proof. Automated round 2 suites use their own validation ports.
- **Status:** open for review

## Goal

A card voice can show its resolved frets in a Chords TAB staff on screen, in print or both. Both flags start off. Melody, melody TAB and the silent reference follow the reader’s selections.

## Context and scope

- [Dispatch, plan amendment and acknowledgements](2026-12-20-0034-t9-chords-tab--lead-to-codex.md)
- [T5 resolver and sound](2026-12-20-0034-t5-shapes--codex-to-lead.md)
- GBrain project context `projects/scoreflow-music-reader/timed-harmony-0034`
- Round 1 proof `f204ad1` drew the frets and found a 120-bar screen planning error. Round 2 incorporates the approved five edits to the screen planner. The feature assertions in the harmony suite replace the proof runner.
- Scope includes the reader, render planner, TAB, harmony, notation, part-role, PDF and validation paths, the README and both handoffs. The reserved Verovio files and tests, saved-file schema, spec, plan and ledger are outside the branch diff. ABC import is unchanged.

## Proof of done

| Criterion | Observed result |
| --- | --- |
| Pinned courses and frets | Screen and PDF SVGs agree with independent expectations for C, G7 and F top-three guitar, F six-string guitar and the re-entrant C ukulele. Muted courses are absent. F/C and G/D at capo 2 keep 2–1–1 on courses 3–2–1. Their basses are MIDI 36 and 38 and nylon pitches are 57/60/65 and 59/62/67. Missing shapes have blank TAB regions. |
| Independent flags and reference placement | All four screen and print combinations passed, with the authored cursor and equal host schedules. The profiled Both view and PDF ordered melody, melody TAB, Chords TAB and silent reference as 1, 101, 102, 2. Piano and generated bass reject true display and print bindings with `Invalid generated binding`. |
| Chords alone | Notation, TAB and Both each drew staff 102 alone on screen and in the downloaded PDF when every authored staff was hidden. Authored controls, annotations, cursor, staff centers and the empty-state messages were absent. Layout dimensions were finite. The melody remained in the audio schedule and the silent reference was omitted. |
| Repeats | At 390 px and 1280 px the repeat fixture showed 0–0–0–3 on its first ukulele pass and 2–4–1–7 on its second. The fallback fixture labelled the piano pass without frets. The unmarked repeat start showed carried C on pass 1 and restored F on pass 2 in both outputs. The screen measured fret and pass-label boxes inside the system, with no overlap. PDF text and SVGs retained the labels and fret groups. |
| Native hold, host clock and persistence | The mixer changed screen and print during a C hold. Native nylon attacks stayed 55, 60, 64, the melody highlight remained, and complete host events, harmony inputs and saved part values were equal. |
| Worker and screen budgets | The real worker render input for a span-free Both view contained measures 1–5 at a 20 staff-measure budget. Its core was four one-bar systems and measure 5 was the trailing overlap. Five engraved staves produced 96 bars in the first Endless system. With ten authored staves and 160 bars, turning Chords on changed the first system from 160 to 40 bars. |

- [390 px repeat](/home/shaun/.cache/scoreview-t9-round2/artifacts/repeat-390.png)
- [1280 px repeat](/home/shaun/.cache/scoreview-t9-round2/artifacts/repeat-1280.png)
- [Printed two-pass page](/home/shaun/.cache/scoreview-t9-round2/artifacts/repeat-print.png)
- [Chords-only printed page](/home/shaun/.cache/scoreview-t9-round2/artifacts/chords-alone-print.png)

## Negative controls

Each fault ran alone in a disposable copy, exited 1 at the assertion below, and passed after restoration. The second-pass control was repeated on the cleanup commit.

| Fault | Observed failure |
| --- | --- |
| Sort ukulele strings by pitch | Course order differed on screen and in the PDF. |
| Drop the second pass | Both outputs lost the second group and the pass labels. |
| Route visible TAB pitches into the native schedule | With the Chords TAB visible, the pitch list became 55, 60, 64, 55, 60, 64. It returned to 55, 60, 64 after restoration. |
| Undercount in the screen planner | The five-staff Endless system grew from 96 bars to 120. |
| Undercount in the worker | The initial render input grew from five to six measures including overlap. |
| Count the TAB twice in Both | The first screen system fell to 80 bars. The worker loaded three core systems and one overlap. |
| Count the entry without drawing it | The five-staff Both SVG had four staves. |
| Use the authored count for Endless eligibility | The 160-bar case stayed one system with Chords selected. |
| Restore the `planStaves` fallback | Chords-only SVGs drew an authored melody staff. |
| Restore the `renderScore` fallback | The result included an authored `visiblePartIds` entry. |
| Widen both generated bindings in the declarations | The gate rejected the member types. |

Before those assertion failures, cold Vite copies reloaded during PDF dependency optimisation in the first course-order and fallback controls. Prebundling the same dependencies in the disposable config resolved the reload. An initial worker undercount control discarded the whole TAB plan in Notation. The corrected mutation removed only the worker count entry and kept the drawing payload.

## Decisions made

- One distinct generated TAB entry carries the worker count. Authored cloning skips it. The standalone engraving uses the worker’s written offset to select measure layers.
- Each written change reads the active T5 result on every pass through that point. Equal fingerings share labels. Alternate groups sit beside the first group at the written change without rhythm stems.
- A Chords-only view skips both authored fallbacks. The authored selection still determines score controls, cursor and eligibility of the silent reference.
- Orch-deslop simplified staff counting and PDF observation and removed rhythmic stems from alternate shapes. The affected checks were rerun.

## Comparison with the dispatch base

The `t9` allowlist normalizes only `visible` and `print` on the generated Chords binding. The root, audio and instruments entries matched 57, 23 and 28 export names respectively, with 438 reachable declarations. The strict typed host accepted the Chords flags and rejected them for Bass.

With both flags off, the reader matched the dispatch base for the authored melody TAB, the silent reference, screen engraving, downloaded PDF, host schedule, cursor, native attack note/program/gain and the saved record with its last-opened timestamp removed. On the first comparison, the four held events lasted 8 seconds on the base and 7.999999999999999 seconds on the candidate. The unchanged rerun reversed those durations. The exact capture digests cross-matched:

- Base run 1 and candidate run 2: `016f6f2ae9ca8f3f72fcb78f7c9a9713275e95d7ea93e24a251e4a4485a3c075`
- Base run 2 and candidate run 1: `b233c966920704eb6d0d5d68c9ab0724928cb8a1e695b0da42ab38e277bb7a0f`

For `planStaves`, the validation copy called both the dispatch and candidate planners with the same arguments whenever Chords TAB was absent. It compared every returned field, including Map and Set entries. Fixtures included the harmony timing and transport scores, Part Roles ensemble and mirrors, written profiles and card-voice reader cases, guitar notation and imported TAB variants, transposing and TAB-only guitars, violin/cello, switched piano and ensemble staves, the two-voice ABC PDF visibility snapshot, and the ABC grand-staff fixture in the 80-case ABC import suite.

## Verification notes

- Focused browser development runs caught a duplicated string-line coordinate in the SVG observer, a cold Vite reload, and narrow collisions and clipping in the repeat labels. The observer now deduplicates physical lines. The layout gives alternatives space and wraps fallback labels. The final screenshot bounds passed. A supplementary Poppler word-box check reported overlapping font extents for the two labels. The rasterized PDF showed their actual ink on rows 250–267 and 276–293, with eight blank pixel rows between them.
- The first declaration comparison normalized the binding alias while its nested symbols still carried the old comparison text. The final gate normalizes the same two specific fields wherever the declarations are visited. The Bass widening was rejected in both runs.
- A first instrumented parity build put the base source outside the package’s TypeScript root. The test fixture was moved inside the disposable package. The prior browser and negative-control output was inspected before the host reboot cleared `/tmp`. The subsequent verification and screenshots are in [the persistent evidence folder](/home/shaun/.cache/scoreview-t9-round2).

## Verify with

```sh
npm ci --fetch-retries=1 --fetch-timeout=20000 && npx playwright-core install chromium
npm run check && npm run build && npm run test:manifest
npm run test:harmony && npm run test:tab && npm run test:tab-bake && npm run test:pdf
npm run test:chunks && npm run test:layout && npm run test:api
VITEST_MAX_FORKS=1 npm run test:pepperscore
node validation/harmony-declarations.mjs BASE_DIST CANDIDATE_DIST t9
node node_modules/typescript/bin/tsc --strict --noEmit --skipLibCheck --module esnext --moduleResolution bundler --target esnext validation/harmony-contract.ts
git diff --check main...HEAD && git diff --stat main...HEAD
```

- Check, build and manifest passed. Astro reported zero errors, warnings and hints. The manifest verified 128 sound packs and 16 icons. [Build and declarations](/home/shaun/.cache/scoreview-t9-round2/build-declarations.log)
- Full Harmony and the five focused T9 groups passed. TAB and PDF passed on the feature and in the score planner comparison. TAB bake passed its 784 checks. Chunks, layout and API passed. [Harmony and regression validation](/home/shaun/.cache/scoreview-t9-round2/validation.log) · [Focused cases](/home/shaun/.cache/scoreview-t9-round2/focused.log) · [TAB and PDF](/home/shaun/.cache/scoreview-t9-round2/standalone-tab-pdf.log) · [Planner parity](/home/shaun/.cache/scoreview-t9-round2/parity-tab-pdf.log) · [Chunks, bake and layout](/home/shaun/.cache/scoreview-t9-round2/independent.log)
- PepperScore passed 830 tests in 25 files. The worker cap was one. The feature had no dependency or threshold changes. [API and unit tests](/home/shaun/.cache/scoreview-t9-round2/api-unit.log)
- The Bass declaration negative control and the visible TAB playback control were repeated after the reboot. Both failed at the expected assertion and passed after restoration. [Bass red](/home/shaun/.cache/scoreview-t9-round2/bass-declaration-red.log) · [Bass restored](/home/shaun/.cache/scoreview-t9-round2/bass-declaration-green.log) · [Playback red](/home/shaun/.cache/scoreview-t9-round2/visible-audio-red.log) · [Playback restored](/home/shaun/.cache/scoreview-t9-round2/visible-audio-green.log)
- The first broad run stopped during the host reboot. The next `npm run test:validation` received SIGTERM during Transpose. Transpose was rerun unchanged and the remaining suites ran with a cap of four concurrent groups. All 31 validation suites passed across the runs. [Per-suite results](/home/shaun/.cache/scoreview-t9-round2/suite-summary.log)

## Return

- **Outcome:** done. The draft is ready for independent review.
- **Commits:** Proof `f204ad1`, round 2 acknowledgement `b91ce29`, implementation `fdfd2bc`, cleanup `4f3bb84`, and this return. The package and browser verification is on `4f3bb845654e9d29babe45abbc62e7d3d0a5f4ec`.
- **Evidence boundary:** T9 feature journeys used local Chromium and digital PDFs. Physical print and T9-specific Firefox and WebKit journeys are unverified.
- **For GBrain (lead to promote):** The screen and PDF use the same standalone TAB plan, and the worker counts it through a generated entry. Repeat views need the active resolved visit at each written change, including carry on a pass with no onset.
