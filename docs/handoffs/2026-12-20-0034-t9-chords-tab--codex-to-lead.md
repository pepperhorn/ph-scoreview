# Handoff: 0034-t9 — Accompaniment TAB (Codex → lead)

- **Date:** 2026-12-20
- **Type:** return · Kind ui · Risk high
- **Ledger:** 0034 · **Spec:** [Accompaniment TAB](../specs/0034-timed-harmony.md#accompaniment-tab) · **Plan:** [T9](../plans/0034-timed-harmony.md#t9--accompaniment-tab)
- **Branch:** `orch/0034-t9-chords-tab` · **PR:** [#114](https://github.com/pepperhorn/ph-scoreview/pull/114), draft against `main`
- **Comparison base:** `23998049ff2c6fe83ef40ad38f72ac98f31f507a` · **Round 3 dispatch:** `a21eb402` · **Plan blob:** `afd8bb9`
- **Worktree:** [T9 checkout](/home/shaun/.t3/worktrees/ph-vexflow-view/t3-c2229dc5-568333c8e9e0bb38) · Browser verification used ephemeral loopback ports.
- **Dispatch and acknowledgements:** [lead to Codex](2026-12-20-0034-t9-chords-tab--lead-to-codex.md)

## Goal and scope

Card-backed generated Chords can be shown or printed through independent host fields and mixer controls. Both choices default to off. Each displayed fingering uses the resolved visit from [T5](2026-12-20-0034-t5-shapes--codex-to-lead.md). Round 3 addresses [R1](https://github.com/pepperhorn/ph-scoreview/pull/114#pullrequestreview-6429893161). Project context came from GBrain page `projects/scoreflow-music-reader/timed-harmony-0034`.

The diff stays within the T9 ownership list and the six approved screen planner changes. The scope audit passed for the three reserved Verovio sources and adjacent tests, saved-file schema, spec, plan, ledger, dependencies and versions.

## Proof of done

The original proof commit `f204ad1` drew the isolated staff and found a 120-bar screen count where the five-staff layout should allow 96. Round 2 corrected that count through the approved screen planner changes. The round 3 native probe held the horizontal gaps and the marker baseline using the existing Verovio interface. The first live replay reproduced overlap and right-edge clipping in the four-change bar at 390 px. The shared MEI view now reserves the measured widths at each alternative. In the repeated narrow replay all eight markers occupied one row, with a positive gap between the fret groups and clearance to the bar edge. [Native probe evidence](/home/shaun/.cache/scoreview-t9-r3/native-fixed-width.log) · [Red reader replay](/home/shaun/.cache/scoreview-t9-r3/red-dense.log) · [Green reader replay](/home/shaun/.cache/scoreview-t9-r3/shared-spacing.log)

| Criterion | Evidence |
| --- | --- |
| Screen marker layout | The two- and four-change cases exercise Auto bars at default zoom and 390/1280 px. The tests measure marker centring, the common first baseline, gaps, bar clearance and position between staves. A short Auto score stays in one centred system. Explicit counts and Endless retain their requested grouping and Endless scrolls. |
| PDF marker layout | The preview gives the 48-marker bar a line of its own. Saved PDF checks measure marker and fret positions, margin clearance, fallback line clearance and the aspect ratio of the uniformly scaled marker. Poppins bounds enter preflight before lines are assigned. |
| Fingerings and repeats | The exact vectors include a ukulele whose pitch order differs from its course order, six-string and top-three guitar, missing shapes, and F/C to G/D at capo 2. Equal fingerings remain stemless. Alternative passes keep their distinct frets, ranges and lists. The unmarked repeat-start case covers a carried first pass and a restored second pass. Piano and silent labels occupy their own second lines. |
| Staff order | Chords follows the displayed melody in Notation, TAB and Both, after its own TAB where present and before the reference and next part. The grand-staff PDF order with reference is 1, 2, 104, 4, 3. The hidden bound melody keeps its position relative to the following part. |
| Practice and mixing | The mixer retains the instrument name. Practice hides the two buttons and suppresses both session choices in screen and print. A host override restores its own field. The session choices return after practice. Native Chords attacks and the authored cursor remain aligned. |
| Chords-only harmony | The transposed slash and off-note missing-shape labels remain at beats 1 and 2 of written bars 1 and 13, on Chords staff 102. The test forces the later screen chunk and checks the names in the downloaded PDF. The chord-symbol option removes both names and the melody's own TAB receives one set. |
| Worker and screen budgets | The first forced core contained four one-bar systems and one trailing overlap measure at a 20 staff-measure budget. The five-staff Endless case drew 96 bars. The ten-part boundary drew 40 bars with Chords visible and 160 when hidden. |

- [Two changes at 390 px](/home/shaun/.cache/scoreview-t9-r3/art-final/dense-2-390.png) · [1280 px](/home/shaun/.cache/scoreview-t9-r3/art-final/dense-2-1280.png) · [PDF with piano pass](/home/shaun/.cache/scoreview-t9-r3/art-final/dense-2-390-print.png)
- [Four changes at 390 px](/home/shaun/.cache/scoreview-t9-r3/art-final/dense-4-390.png) · [1280 px](/home/shaun/.cache/scoreview-t9-r3/art-final/dense-4-1280.png) · [PDF](/home/shaun/.cache/scoreview-t9-r3/art-final/dense-4-390-print.png)
- [Twelve passes at 390 px](/home/shaun/.cache/scoreview-t9-r3/art-final/twelve-passes.png) · [Width-fitted oversized system](/home/shaun/.cache/scoreview-t9-r3/art-final/oversize-bar-print.png)
- [Melody, its TAB and following part](/home/shaun/.cache/scoreview-t9-r3/art/ensemble-order.png) · [Grand staff, Chords, reference and following part](/home/shaun/.cache/scoreview-t9-r3/art/grand-staff-all.png) · [PDF](/home/shaun/.cache/scoreview-t9-r3/art/grand-staff-order-print.png)
- [Chords-only missing shape](/home/shaun/.cache/scoreview-t9-r3/art-final/chords-only-missing-shape.png) · [PDF](/home/shaun/.cache/scoreview-t9-r3/art-final/chords-only-missing-shape-print.png)

## Decisions made

- Invisible harmony spacing elements reserve the full marker and fret extents in native engraving. Natural, uncompressed systems preserve those gaps. Vertical fits a wide system after engraving. The PDF fits only the oversized system on its assigned line and removes the spacing elements before composition.
- Printed pass-marker lines are positioned separately using the embedded Poppins advance. The outer MEI text size sets the baseline distance so fallback lines retain clearance.
- Chords-only symbols come from the respelled MusicXML view at the existing written timestamps. Retargeting before pruning preserves their spelling and anchors even where there is no fret. Chords frets and names stay out of the cursor and sounding timeline.

## Dispatch-base comparison

Against `23998049`, the flag-off case matched score HTML, mix, cursor, schedule, rendered PDF pixels and text, and the saved record without the last-opened field. The native capture matched five note/program/gain tuples with durations evaluated to the nearest nanosecond. The first base capture used a helper that did not exist at the dispatch commit. The second used the same browser helper for both checkouts and matched. [Base capture](/home/shaun/.cache/scoreview-t9-r3/off-base-2.log) · [Candidate capture](/home/shaun/.cache/scoreview-t9-r3/off-candidate-1.log)

## Negative controls

Each control ran alone on a disposable copy. The three reserved Verovio sources were also left untouched there. Restoring the feature passed the corresponding check.

| Removed or changed | Failure observed |
| --- | --- |
| Within-bar native spacing | The four-change fixture failed the gap between marker boxes. The first replay also failed marker clearance between staves. |
| Vertical label allowance | The 1340 px Auto boundary changed from one bar per line to two. |
| PDF Poppins allowance | The PDF fit preview changed from `[1, 3]` bars per line to `[2, 2]`. |
| Anchored staff placement | Chords moved below the following part. |
| Generated practice preset | The effective screen and print choices remained `[true, true]`, where the preset expects `[false, false]`. The first control waited for the wrong state to change and timed out. The updated test asserts the resolved mix directly. |
| Chords-only names | The first bar lost both labels. |
| Course order and second repeat pass | The pitch-sorted ukulele failed the exact fret assertions on screen and in PDF. Dropping the second pass lost its group and markers in both outputs. |
| TAB pitches in playback | Starting native playback with Chords shown repeated the three card pitches. |
| Screen and worker staff counts | The undercount grew the first Endless system from 96 to 120 bars and the first core from four to five systems in separate controls. Double counting reduced these to 80 bars and three core systems. The first worker-only control also removed the Notation plan and timed out. The refined control undercounts only the worker entry in Both. |
| Counted staff left undrawn | The five-staff Both assertion saw four staves. |
| Authored-only Endless eligibility | The ten-staff score stayed one 160-bar system. |
| Each authored fallback | The planner fallback restored the hidden melody SVG staff. The result fallback populated `visiblePartIds`. |
| Generated Bass declaration widening | The declaration gate rejected `boolean` for the two generated binding fields. |

[Layout and behavior controls](/home/shaun/.cache/scoreview-t9-r3/control-a-controls.log) · [Gap and practice assertions](/home/shaun/.cache/scoreview-t9-r3/control-gap-controls.log) · [Course, playback, count and fallback controls](/home/shaun/.cache/scoreview-t9-r3/control-b-controls.log) · [Refined worker count](/home/shaun/.cache/scoreview-t9-r3/control-worker-controls.log) · [Bass declaration red](/home/shaun/.cache/scoreview-t9-r3/bass-declarations-fault.log) · [Restored declaration comparison](/home/shaun/.cache/scoreview-t9-r3/bass-declarations-restored.log)

## Verify with

```sh
npm run check && npm run build && npm run test:manifest
npm run test:harmony && npm run test:tab && npm run test:tab-bake && npm run test:pdf
npm run test:chunks && npm run test:layout && npm run test:api
VITEST_MAX_FORKS=1 npm run test:pepperscore
node validation/harmony-declarations.mjs BASE_DIST CANDIDATE_DIST t9
node node_modules/typescript/bin/tsc --strict --noEmit --skipLibCheck --module esnext --moduleResolution bundler --target esnext validation/harmony-contract.ts
git diff --check main...HEAD && git diff --stat main...HEAD
```

- Check, build and manifest passed twice, with the final pass after source cleanup. Astro reported zero errors, warnings and hints. The manifest verified 128 local packs and 16 icons. The declaration gate matched 57 root, 23 audio and 28 instrument exports across 438 reachable declarations with the T9 allowlist. The strict host fixture passed. [Build and declaration output](/home/shaun/.cache/scoreview-t9-r3/build-and-declarations-2.log)
- TAB, TAB bake, chunks, layout, API and PepperScore passed. TAB bake ran 784 checks and PepperScore ran 830 tests in 25 files. The first chunks run encountered a missing file while the dist was rebuilding and the test server attempted a second response header. Layout also found the dist missing. Both passed on unchanged reruns after the build. The first TAB run lost its active Playwright page during a reload and passed unchanged on rerun. [TAB](/home/shaun/.cache/scoreview-t9-r3/suite-tab-2.log) · [TAB bake](/home/shaun/.cache/scoreview-t9-r3/suite-tab-bake-1.log) · [Chunks](/home/shaun/.cache/scoreview-t9-r3/suite-chunks-2.log) · [Layout](/home/shaun/.cache/scoreview-t9-r3/suite-layout-2.log) · [API](/home/shaun/.cache/scoreview-t9-r3/suite-api-1.log) · [Unit tests](/home/shaun/.cache/scoreview-t9-r3/suite-pepperscore-1.log)
- The first full Harmony run encountered a Vite reload during profile tests. The T9-only run ended with SIGTERM after staff order and practice. The missing-shape names case passed separately, including the later chunk and PDF. Earlier focused attempts exposed loose test bounds from considering only the first interrupted staff path, a mix assertion that ran before repaint and a worker observer that interrupted PDF preflight. The updated tests capture the full staff line, wait for the mix, and preserve the PDF worker reply. The full Harmony rerun passed, including all legacy and final T9 cases. It used the candidate source in a disposable copy with a separate Vite cache to avoid browser reloads. [Full Harmony](/home/shaun/.cache/scoreview-t9-r3/harmony-2.log) · [Earlier attempts](/home/shaun/.cache/scoreview-t9-r3)
- PDF function checks passed for layout, vector output, positioning, fonts, colour and raster alignment. The full PDF run reached the large-export gate at 1,762 ms against 500 ms while other checks were active. The isolated rerun of that same 30-part, 12-bar case passed at 283 ms with the 500 ms limit and the same fixture. Cancellation latencies were 0, 25 and 27 ms. [PDF regression](/home/shaun/.cache/scoreview-t9-r3/suite-pdf-1.log) · [Timing rerun](/home/shaun/.cache/scoreview-t9-r3/suite-pdf-timing-2.log)
- Orch-deslop removed a redundant path to the melody ID and clarified the assertions for the practice preset and marker gaps. The rechecks covered the source diff, both focused controls, full Harmony and PDF. Whitespace and ownership audits passed. The full CI matrix is handled by the draft PR checks.

## Return

- **Outcome:** done. The draft is ready for independent review.
- **Commits:** Round 3 acknowledgement `32571ef`, implementation `33175d6`, practice assertion `d60b40e` and this return.
- **Evidence boundary:** The T9 journeys used local Chromium and digital PDFs. Physical phone use, physical printing, and T9-specific Firefox and WebKit journeys are unverified.
- **Open questions:** None.
- **For GBrain:** Verovio natural spacing holds the repeat marker and fret gaps through both views. Fit inline systems after engraving and keep the original authored timestamp when moving a chord name to a Chords-only view.
