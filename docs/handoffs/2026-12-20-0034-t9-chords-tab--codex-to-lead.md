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

## Round 4 · Line layout

- **Dispatch:** `49a06fc` · **Plan blob:** `3d2d1f495fa76db75fff46e23bf0bc88d7fd2f99`
- **Acknowledgement:** `1084170` · **Tested source:** `66b287b50847f47381b08537be683ae8f96acf7c`

### Proof of done

In local Chromium, the paired eight-bar songs use quarter notes and one chord per bar. The repeat variant has two alternate fingerings for each chord in the two-bar repeat. The paired run toggles only Chords visibility. Ordered measure IDs, the right staff endpoints and the left endpoints of later systems agree within 2 CSS px. The first system clears the label and controls. Stave height varies by at most 1 CSS px within each score and retains at least 85% of its paired hidden height.

| Fixture | 390 px Chords on | 390 px hidden | 1280 px Chords on | 1280 px hidden |
| --- | ---: | ---: | ---: | ---: |
| Quarter-note song | 40.0 px on all 8 lines | 40.0 px | 84.5 px on both lines | 84.5 px |
| Two-bar repeat | 40.0 px on all 8 lines | 40.0 px | 76.0 px on both lines | 84.5 px |
| Two changes, two passes | 37.2 and 37.1 px | — | 84.5 px | — |
| Four changes, two passes | 26.8 px on both lines | — | 84.5 px on both lines | — |

Both narrow dense cases meet their existing 36 and 26 px targets. The same tests check fret and marker clearance, the piano line, per-group centring, a common marker baseline, explicit counts, Endless, and a short centred Auto score. At 390 px, the forced three-bar stress case with 48 markers fits at a much smaller scale. Its check covers grouping and gaps.

The ordinary Letter PDF preview and downloaded engraving both hold `[3, 3, 2]` bars with Chords on and hidden. At 144 dpi, saved-PDF right staff endpoints agree within 2 raster px, including the partial last line. The later left endpoints are 68 px in both views. With the Chords label, the first left endpoint is 114 px in both Chords-on files and 68 px in the hidden files. The oversized bar prints on its own line within the printable margins. Its stave is 22 raster px tall and the following regular stave is 37 raster px, the nominal 6.5 mm at 144 dpi. The marker aspect and gaps survive. [Round 3 broken layout](/home/shaun/.cache/scoreview-t9-r4/red.log)

### Evidence

- Quarter-note song at 390 px [Chords hidden](/home/shaun/.cache/scoreview-t9-r4/art-final/song-390-hidden.png) · [Chords shown](/home/shaun/.cache/scoreview-t9-r4/art-final/song-390-on.png). At 1280 px [Chords hidden](/home/shaun/.cache/scoreview-t9-r4/art-final/song-1280-hidden.png) · [Chords shown](/home/shaun/.cache/scoreview-t9-r4/art-final/song-1280-on.png).
- Two-bar repeat at 390 px [Chords hidden](/home/shaun/.cache/scoreview-t9-r4/art-final/repeat-song-390-hidden.png) · [Chords shown](/home/shaun/.cache/scoreview-t9-r4/art-final/repeat-song-390-on.png). At 1280 px [Chords hidden](/home/shaun/.cache/scoreview-t9-r4/art-final/repeat-song-1280-hidden.png) · [Chords shown](/home/shaun/.cache/scoreview-t9-r4/art-final/repeat-song-1280-on.png).
- Dense with two changes at [390 px](/home/shaun/.cache/scoreview-t9-r4/art-final/dense-2-390.png) and [1280 px](/home/shaun/.cache/scoreview-t9-r4/art-final/dense-2-1280.png), with [narrow export](/home/shaun/.cache/scoreview-t9-r4/art-final/dense-2-390-print.png) and [wide export](/home/shaun/.cache/scoreview-t9-r4/art-final/dense-2-1280-print.png).
- Dense with four changes at [390 px](/home/shaun/.cache/scoreview-t9-r4/art-final/dense-4-390.png) and [1280 px](/home/shaun/.cache/scoreview-t9-r4/art-final/dense-4-1280.png), with [narrow export](/home/shaun/.cache/scoreview-t9-r4/art-final/dense-4-390-print.png) and [wide export](/home/shaun/.cache/scoreview-t9-r4/art-final/dense-4-1280-print.png).
- Downloaded PDF rasters for the quarter-note song [Chords hidden](/home/shaun/.cache/scoreview-t9-r4/art-final/song-1280-hidden-print.png) · [Chords shown](/home/shaun/.cache/scoreview-t9-r4/art-final/song-1280-on-print.png) and repeat [Chords hidden](/home/shaun/.cache/scoreview-t9-r4/art-final/repeat-song-1280-hidden-print.png) · [Chords shown](/home/shaun/.cache/scoreview-t9-r4/art-final/repeat-song-1280-on-print.png).
- [Twelve passes on screen](/home/shaun/.cache/scoreview-t9-r4/art-final/twelve-passes.png) · [Width-fitted PDF raster](/home/shaun/.cache/scoreview-t9-r4/art-final/oversize-bar-print.png) · [Downloaded PDF](/home/shaun/.cache/scoreview-t9-r4/art-final/oversize-bar.pdf).

### Decisions made

- Shared MEI spacing uses two nonbreaking spaces with a font size set to the required width. The model counts the native gap once, giving about 53 layout units for `1×` over a single-digit fret. A two-alternative change with a fretless pass gives the first display-only group five eighths of its original interval. The written onset, total interval, pass association and sounding timeline stay intact.
- Vertical negotiates a common scale across the lines, preserving the first gutter and physical page margins. When the paired hidden layout has the same bar plan and ends with a short final line, the existing renderer call provides the target width so Chords can justify to that endpoint.
- PDF preflight consumes natural system extents and the Poppins allowance. A PDF system containing an oversized bar uses its natural markup with one uniform transform. The following regular system uses the selected paper geometry. Generated-Chords pages align native measure numbers into the printable margin.

### Negative controls

| Fault | Assertion that failed |
| --- | --- |
| Disable Vertical justification | Right staff endpoint in the 390 px ordinary song |
| Disable final PDF justification | Downloaded staff endpoint with the paired hidden baseline |
| Restore independent first-system shrink | Width-limited first stave and later staves differ in size |
| Remove within-bar spacers | Two consecutive marker boxes touch or overlap |
| Omit the Vertical label allowance | Narrow Vertical boundary draws at full nominal size |
| Omit the Poppins allowance | PDF preflight changes from `[3, 1]` to `[4]` |

The restored run passed each control. The first independent-fit mutation stayed green because it retained the common fitted zoom. The refined fault restores the old first-system-only cap. The first gap controls stayed green at the smaller marker size. An added twelve-pass case with alternating non-consecutive pass lists fails without the spacer and passes with it. No sizing threshold changed. [Vertical justification](/home/shaun/.cache/scoreview-t9-r4/control-a-controls.log) · [PDF and fit allowances](/home/shaun/.cache/scoreview-t9-r4/control-b-controls.log) · [Independent shrink](/home/shaun/.cache/scoreview-t9-r4/control-fit-controls.log) · [Within-bar spacing](/home/shaun/.cache/scoreview-t9-r4/control-gap-final-controls.log)

Earlier focused runs found narrow marker overlap, an incorrectly stretched final line, a raster buffer limit and a Vite reload. The oversized PDF replay then caught debug bounding boxes in the replacement markup and a measure number crossing the printable margin. The passing focused run uses the final SVG path and corrected measure number anchor. [Focused replay](/home/shaun/.cache/scoreview-t9-r4/spacing-final3.log) · [Development and control attempts](/home/shaun/.cache/scoreview-t9-r4)

The affected Round 3 controls also failed their own assertions and passed after restoration. They remove the Chords-only names, sort ukulele courses by pitch, and drop the second repeat pass. [Round 3 control replay](/home/shaun/.cache/scoreview-t9-r4/control-r3-final-controls.log)

### Verification

- The final check, build and manifest passed after orch-deslop. The declaration gate used a fresh build of the exact dispatch commit `670930d4c7e6cc8028de45237af3bb544f1213a4`. With the T9 allowlist, it matched 57 root, 23 audio and 28 instrument exports across 438 reachable declarations. The strict host fixture passed. [Check, build and manifest](/home/shaun/.cache/scoreview-t9-r4/build-final.log) · [Exact dispatch build](/home/shaun/.cache/scoreview-t9-r4/dispatch-base-build.log) · [Exact declaration comparison](/home/shaun/.cache/scoreview-t9-r4/declarations-exact.log)
- Full Harmony passed on the unchanged isolated rerun. The first run exceeded the wait in the legacy visibility toggle during a held note. [First attempt](/home/shaun/.cache/scoreview-t9-r4/full-harmony.log) · [Isolated rerun](/home/shaun/.cache/scoreview-t9-r4/full-harmony-alone.log)
- With both flags hidden, the exact dispatch and candidate captures agree on score HTML, mixer, cursor, schedule, native attacks, downloaded PDF words and pixels, and the saved record with its last-opened timestamp removed. The earlier direct `planStaves` comparison covered Harmony, Part Roles, guitar and imported TAB, instrument switching, and ABC PDF and import fixtures. [Dispatch capture](/home/shaun/.cache/scoreview-t9-r4/off-base.log) · [Candidate capture](/home/shaun/.cache/scoreview-t9-r4/off-candidate.log) · [Round 2 planner evidence](https://github.com/pepperhorn/ph-scoreview/blob/7495125/docs/handoffs/2026-12-20-0034-t9-chords-tab--codex-to-lead.md#comparison-with-the-dispatch-base)
- The PDF figures come from the downloaded files. [Raster measurements](/home/shaun/.cache/scoreview-t9-r4/pdf-raster-final.log)
- TAB, TAB bake, chunks, layout, API and PepperScore passed. TAB bake ran 784 checks. PepperScore ran 830 tests in 25 files. [TAB](/home/shaun/.cache/scoreview-t9-r4/suite-tab-1.log) · [TAB bake](/home/shaun/.cache/scoreview-t9-r4/suite-tab-bake-1.log) · [Chunks](/home/shaun/.cache/scoreview-t9-r4/suite-chunks-1.log) · [Layout](/home/shaun/.cache/scoreview-t9-r4/suite-layout-1.log) · [API](/home/shaun/.cache/scoreview-t9-r4/suite-api-1.log) · [PepperScore](/home/shaun/.cache/scoreview-t9-r4/suite-pepperscore-1.log)
- The full Chromium PDF suite passed. The 30-part, 12-bar export had a 465 ms maximum timer gap against the 500 ms limit. Cancellation took 0, 43 and 27 ms. [PDF regression](/home/shaun/.cache/scoreview-t9-r4/suite-pdf-1.log)
- The whitespace and ownership checks passed. The complete repository validation command also runs in CI. [Scope audit](/home/shaun/.cache/scoreview-t9-r4/scope.log) · [Local aggregate validation log](/home/shaun/.cache/scoreview-t9-r4/validation-final.log)

### Round 4 return

- **Outcome:** Done for the T9 dispatch checks. The draft is ready for independent review.
- **Verification boundary:** Local Chromium and digital PDFs. Physical phone use, physical printing, and T9-specific Firefox and WebKit journeys are unverified. The full repository aggregate was still running when this handoff was written.
- **Open questions:** None.
- **For GBrain:** Exact native spacing and a common final scale preserve the paired endpoints, with a separate fit only for oversized PDF systems.

## Round 5 · Measured lines

- **Dispatch:** `5c76a70` · **Plan blob:** `3340454e01fa3fd0820aef1e7697daf55142d74f`
- **Review:** [R2 on 10db4af](https://github.com/pepperhorn/ph-scoreview/pull/114#pullrequestreview-6430729373)
- **Acknowledgement:** `c99b5b8`

### Proof of done

At 390 px, the old layout reversed the pass order and overlapped marker boxes by up to 14.4 px in the two-change fixture with the reference on. The four-change fixture overlapped by up to 4.7 px. The first-line probe was skipped whenever the Chords estimate dominated the authored estimate. That estimate left out the reference label and some opening notation. [Original geometry](/home/shaun/.cache/scoreview-t9-r5/red.log) · [Pass order assertion on the old code](/home/shaun/.cache/scoreview-t9-r5/red-assert.log)

On Chords-on Vertical scores, the existing worker calls measure the first line and each later line at their written breaks. The width pass switches off justification and duration-based expansion to find the spacing minimum. The final render retains the regular duration spacing and fits one stave scale within the first control gutter and the other lines' page widths. Ordinary lines retain their original physical margins. Dense lines use Verovio's usual margins at the fitted scale. The screen's last line keeps its native extent. The PDF can match a hidden endpoint when the final shown line's natural extent and marker allowance fit at that endpoint.

| Fixture at 390 CSS px | Reference off | Reference on |
| --- | ---: | ---: |
| Two changes, two passes | 32.3 px | 28.9 px |
| Two changes, two passes, piano fallback | 30.9 px | — |
| Four changes, two passes | 23.4 px | 21.5 px |
| Two changes, alternating pass lists | 26.5 px | 24.0 px |

The gap and pass-order assertions expected each marker and fret group by its written bar and change. The tests covered ukulele and six-string guitar, ranges and nonconsecutive lists, the reference on and off, 390/768/1280 px, 150% zoom, and an explicit bar count. Measured stave heights stayed within 1 CSS px per score. The 768 px ordinary dense cases were 49.2–49.4 px. At 1280 px they were 84.5 px.

The screen and PDF labels share a 45% font size with Chords shown. A leading nonbreaking space reserves the few units by which the embedded print face overhangs Verovio's label box. The two-line descriptions use 36% against 44% for the pass marker. The tests check both piano and silent in computed screen text sizing and extracted PDF text. The piano-reference PDF holds the chosen 3/1 grouping and gives the crowded final line its safe extent.

### Layout controls

The old first-line skip causes marker overlap on the 390 px reference fixture with the revised type sizes. Measuring only the highest estimate among later lines causes overlap on bar 5 in the forced-chunk fixture. The estimate ranked bar 2 ahead of bar 5 at 458 and 229 units. The actual compact widths were 677 and 1,363 units. A first fixture already inverted the rankings, but its marker groups stayed separate in the fault. Moving the two changes to adjacent sixteenth-note onsets produced the required marker failure. Both targeted controls passed after restoration. [First-line control](/home/shaun/.cache/scoreview-t9-r5/control-first-summary.log) · [Later-line control](/home/shaun/.cache/scoreview-t9-r5/control-later2-summary.log)

### Additional renders

Seven Chromium cases crossed 320, 390, 768 and 1280 px with two to six parts, the reference on and off, key changes, accidental-bearing sixteenths, lyrics, 150% and 200% zoom, and explicit and Auto counts. All target bars had four expected marker and fret boxes with positive gaps and edge clearance. All systems shared a stave height. The most crowded cases measured 6.2 px at 320 and 8.6–9.9 px at 390. They fit the explicit grouping, but were difficult to read at those sizes. The ordinary paired and five narrow target fixtures are separate from this stress coverage. [Measurements](/home/shaun/.cache/scoreview-t9-r5/adversarial.log) · [Inspected images](/home/shaun/.cache/scoreview-t9-r5/extra-cases.png)

- Two changes at 390 px [reference off](/home/shaun/.cache/scoreview-t9-r5/screens/measured-2-390-no-reference.png) · [reference on](/home/shaun/.cache/scoreview-t9-r5/screens/measured-2-390-reference.png).
- Four changes at 390 px [reference off](/home/shaun/.cache/scoreview-t9-r5/screens/measured-4-390-no-reference.png) · [reference on](/home/shaun/.cache/scoreview-t9-r5/screens/measured-4-390-reference.png).
- Nonconsecutive pass lists at 390 px [reference off](/home/shaun/.cache/scoreview-t9-r5/screens/measured-2-390-no-reference-list.png) · [reference on](/home/shaun/.cache/scoreview-t9-r5/screens/measured-2-390-reference-list.png).
- [Later system in a forced chunk](/home/shaun/.cache/scoreview-t9-r5/screens/measured-later-chunk.png) · [Piano fallback PDF raster](/home/shaun/.cache/scoreview-t9-r5/screens/piano-reference-print.png) · [Downloaded PDF](/home/shaun/.cache/scoreview-t9-r5/screens/piano-reference.pdf).

### First paint

Chromium at 1280 px, two authored parts, three paired runs per condition. The timer starts when the fixture submits the score to the reader and ends on the first animation frame after the first score SVG appears. Worker times run from request to reply. The 1,200-bar fixture exceeds the 2,400 staff-measure import threshold and confirmed chunked import.

| Bars | Candidate natural-width worker time, median | Added versus 10db4af natural-width calls | First paint versus 10db4af shown, paired median | First paint versus candidate hidden, paired median |
| --- | ---: | ---: | ---: | ---: |
| 240 | 584 ms | +386 ms | −238 ms | +556 ms |
| 1,200 | 7,289 ms | +7,003 ms | +6,341 ms | +7,302 ms |

The smaller fixture's wall-clock samples varied under shared load. The chunked slowdown held in all three pairs. The candidate reads every later line before first paint because the screen fit needs one safe scale, and the estimate can rank a line with a new key and short notes below a denser TAB bar. The first benchmark harness missed its start timestamp because Vite extracted the inline module. A second launch exited before measurement because its shell lacked the artifact path. The recorded samples used the corrected fixture hook. [Samples](/home/shaun/.cache/scoreview-t9-r5/perf.log) · [Medians](/home/shaun/.cache/scoreview-t9-r5/perf-summary.log) · [First harness attempt](/home/shaun/.cache/scoreview-t9-r5/perf-attempt1.log) · [Second launch](/home/shaun/.cache/scoreview-t9-r5/perf-attempt2-launch.log)

### Final verification

- Source commit `ae47646e89a90b1e2bea28537bfc75387dd2ce39`. Orch-deslop consolidated the later request loop around the existing worker call and removed a redundant justification override. The final check, build, manifest, strict host fixture and declaration gate passed. The declaration comparison used the exact dispatch build `670930d4` and matched 438 reachable declarations with the T9 allowlist. [Build and declaration output](/home/shaun/.cache/scoreview-t9-r5/build-final.log) · [Ownership and whitespace audit](/home/shaun/.cache/scoreview-t9-r5/scope.log)
- `npm run test:validation` passed, including Harmony, TAB, TAB bake, chunks, layout, API, PepperScore and Chromium PDF. The 30-part, 12-bar PDF export had a 426 ms maximum timer gap against 500 ms. Cancellation took 0, 39 and 28 ms. No timing rerun was needed. [Full validation](/home/shaun/.cache/scoreview-t9-r5/validation.log)
- In development, default natural spacing missed the narrow floors. Compact spacing in the final engraving also exposed overlapping piano text. The passing layout uses compact uncompressed widths for measurement and regular duration spacing for the final engravings. An early PDF replay exposed label ink outside the left margin. The label allowance moved that ink inside. The first final-line fixture still fit the hidden endpoint, so the final fixture uses six passes to exercise the wider safe extent. [Development measurements](/home/shaun/.cache/scoreview-t9-r5) · [Final screen captures](/home/shaun/.cache/scoreview-t9-r5/final-dense-1.png) · [Final PDF and forced-chunk captures](/home/shaun/.cache/scoreview-t9-r5/final-stress-1.png)
- The exact-source controls reproduced both Round 5 overlaps. They also caught missing within-bar spacers, separate stave sizes, unjustified screen and PDF systems, missing Poppins allowance, and an unsafe PDF final-line override. Every restored run passed. [First system](/home/shaun/.cache/scoreview-t9-r5/exact-first.log) · [Later system](/home/shaun/.cache/scoreview-t9-r5/exact-later.log) · [Screen controls](/home/shaun/.cache/scoreview-t9-r5/exact-regression-a-summary.log) · [PDF controls](/home/shaun/.cache/scoreview-t9-r5/exact-regression-b-summary.log)
- The old Vertical label control's height check stayed green. In the amended model, subtracting the label budget from the measured width fails a direct check of the opening page sent to Verovio. It leaves 485 units for a line requiring 604. Restoration allocates 616 units. The first measurement hook picked a startup probe. The final replay selects the last probe after the Chords view paints. [Fault](/home/shaun/.cache/scoreview-t9-r5/exact-label-width2-fault.log) · [Restored](/home/shaun/.cache/scoreview-t9-r5/exact-label-width2-restored.log)
- The Chords-only name, ukulele course order and second-pass controls each failed on the fault and passed when restored. The flags-off capture matched the dispatch base for screen markup, mix, cursor, schedule, native attacks, PDF words and pixels, and the saved record with its last-opened timestamp removed. [Earlier controls](/home/shaun/.cache/scoreview-t9-r5/exact-earlier-controls.log) · [Dispatch parity capture](/home/shaun/.cache/scoreview-t9-r5/off-base.log) · [Candidate parity capture](/home/shaun/.cache/scoreview-t9-r5/off-candidate.log)

### Round 5 return

- **Outcome:** Done. The draft is ready for independent review.
- **Remaining limitations:** First paint is slower on the 1,200-bar chunked Chords-on score. Dense narrow explicit layouts trade stave size for clearance. The seven additional renders measured TAB gaps and clearance on the target bar and visually inspected the score. They did not measure lyric text clearance. Physical phone use, physical printing, and T9-specific Firefox and WebKit journeys are unverified.
- **Open questions:** None.
- **For GBrain:** The marker-width estimate can miss the true limiting line at key changes with short notes. Measure each uncertain line in its engraved context before fitting a common scale. Project context came from `projects/scoreflow-music-reader/timed-harmony-0034`.

## Round 6 · Short systems and the 320 px gutter

- [Round 6 dispatch](2026-12-20-0034-t9-chords-tab--lead-to-codex.md#round-6--final-fixes-after-independent-review-3) and [R3 review](https://github.com/pepperhorn/ph-scoreview/pull/114#pullrequestreview-6431244920)
- Reviewed base `3afba40db7c8219ebb723e7ea7d1e3f403c436b6`, merged dispatch `0149a00171042f396b67db259839392e5fe907b2`, acknowledgement `ae317f2`, render commit `736789826ee6ec41847740b6292ba19caa0cd763`, final render commit `8501d07`
- Local branch `orch/0034-t9-chords-tab-r6` in `/home/shaun/.t3/worktrees/ph-vexflow-view/t3-64262b45-e4a99e0703541759`. Remote branch `orch/0034-t9-chords-tab`, [draft #114](https://github.com/pepperhorn/ph-scoreview/pull/114).
- GBrain project context came from `projects/scoreflow-music-reader` and `projects/scoreflow-music-reader/timed-harmony-0034`.

### Proof of done

The permanent Chromium tests reproduced both R3 blockers before the render edits. At 768 and 1280 CSS px, the eight-quarter-note-bar exercise, four-bar explicit repeat and three- and four-bar Auto exercises put two engraved systems in one reader block. The 320 px first-bar repeat overlapped the pass markers by 0.63–1.43 px, touched the repeat dots by 0.14–0.85 px and added 7–10 px of sideways scroll across two, three and six authored parts, with the reference on and off. [Short failures](/home/shaun/.cache/scoreview-t9-r6/red-short.log) · [Phone failures](/home/shaun/.cache/scoreview-t9-r6/red-phone.log) · [Exact repeat-dot control](/home/shaun/.cache/scoreview-t9-r6/control-min-gutter-fault.log)

- **Short exercises.** The one-page probe measures regular spacing with justification off before choosing the fit. Explicit settings keep the 3-, 4- and 8-bar groups. Auto keeps the two-bar exercise together and regroups the three- and four-bar exercises as 2+1 and 3+1. The width pass runs again with the new grouping. Each block contains one engraved system and the expected written bar IDs. The suite checks the text and position of each note name and beat count below its own staff, lyrics in the three-bar fixture, both sets of markers and frets in the four-bar repeat, and natural centring of a one-bar exercise at both widths. [Short exercise measurements](/home/shaun/.cache/scoreview-t9-r6/short-final.log)
- **320 px repeat.** The common scale and first engraved page width now use the actual space beside the controls. The first-line fit reserves the margins within that space. Across all six cases the smallest clearances were 3.59 px between pass markers, 8.21 px between fret groups and 3.77 px from repeat dots. The viewport had zero sideways overflow in every case. [Phone measurements](/home/shaun/.cache/scoreview-t9-r6/phone-exact.log)
- **Maximum requested zoom.** The same six-part repeat at 400% exposed the case where fixed physical margins alone exceeded the first-line space and the staff collapsed. The margin rule now uses scale-dependent margins when the fixed ones leave too little room for the staff. Both reference states pass at 400%, with 4.12–4.52 px between pass markers and zero overflow. I inspected both before and after images. [Failing check](/home/shaun/.cache/scoreview-t9-r6/phone-maxzoom-permanent-red.log) · [Passing check](/home/shaun/.cache/scoreview-t9-r6/phone-maxzoom-green.log) · [Before](/home/shaun/.cache/scoreview-t9-r6/before-max-zoom/phone-320-6-reference-max-zoom.png) · [After](/home/shaun/.cache/scoreview-t9-r6/after/phone-320-6-reference-max-zoom.png)
- **Existing fit.** The five 390 px fixtures with two changes, two with piano, four changes, and two and four with the reference reached 32.3, 30.9, 23.4, 28.9 and 21.5 px. Their floors remain 31, 30, 23, 26 and 20 px. The paired ordinary songs, 150% zoom, forced chunks, common height and the 768/1280 px fixtures also ran. [Dense measurements](/home/shaun/.cache/scoreview-t9-r6/focus-measured-dense.log) · [Paired endpoints](/home/shaun/.cache/scoreview-t9-r6/focus-screen-lines.log) · [Forced chunks](/home/shaun/.cache/scoreview-t9-r6/focus-measured-later.log)

I inspected the before and after captures at both widths and all six phone combinations. The lower line of the four-bar Auto exercise was also inspected after scrolling. [768 px exercises](/home/shaun/.cache/scoreview-t9-r6/short-768-2-comparison.png) · [768 px four and eight bars](/home/shaun/.cache/scoreview-t9-r6/short-768-3-comparison.png) · [1280 px four and eight bars](/home/shaun/.cache/scoreview-t9-r6/short-1280-3-comparison.png) · [Bar 4 after scrolling](/home/shaun/.cache/scoreview-t9-r6/after/short-1280-4-auto-line-2.png) · [Phone captures, two and three parts](/home/shaun/.cache/scoreview-t9-r6/phone-1-comparison.png) · [Phone captures, three and six parts](/home/shaun/.cache/scoreview-t9-r6/phone-2-comparison.png) · [All before images](/home/shaun/.cache/scoreview-t9-r6/before) · [All after images](/home/shaun/.cache/scoreview-t9-r6/after)

### Decisions made

- Chords-on Vertical uses the actual available first-system width, so both physical margins and the first system fit beside the gutter.
- Encoded multi-system layouts retain their compact minimum-width measurements and one scale. A whole score with no encoded break uses the regular width before it can fall through to the engraver's automatic breaking.
- R3 finding 3 is deferred to S67 under the common-scale rule. Finding 4 follows the requested zoom cap.
- This round changes the Chords-on Vertical fit, `validation/harmony-tab.mjs` and the two handoffs. The dispatch merge accounts for the ledger and plan history. The scope audit confirms the dispatch exclusions. [Scope audit](/home/shaun/.cache/scoreview-t9-r6/scope.log)

### Negative controls and parity

The six source faults ran independently in a disposable copy of the candidate. Each fault exited 1 at the named assertion. Each restored run exited 0.

| Fault | Failed assertion |
| --- | --- |
| Compact measurement for an unbroken page | The 768 px eight-bar block contains two engraved systems. |
| Old 180 px fit and page-width clamp | The two repeat pass markers overlap at 320 px. |
| Skip the measured first width for dense chords | First-bar pass markers overlap with the reference on at 390 px. |
| Measure only the highest-estimated later line | The forced-chunk case overlaps on written bar 5. |
| Bypass screen justification | The first ordinary 390 px line ends at 420 px instead of 354 px. |
| Use a separate fit for the first staff | The width-limited first and later systems differ in stave size. |

[Negative control summary](/home/shaun/.cache/scoreview-t9-r6/control-summary.log)

The fresh `23998049` build and candidate agree with both flags off on score markup, mix, cursor, native attacks, host schedule, saved record with its last-opened fields removed, and downloaded PDF text and pixels. The first parity attempt used a prior harness path whose dependencies had been removed. The completed runs import the current validation harness and use the same fixture on both trees. The final candidate matched on an unchanged rerun after a cold-copy PDF download timeout. [Dispatch capture](/home/shaun/.cache/scoreview-t9-r6/off-base.log) · [Candidate capture](/home/shaun/.cache/scoreview-t9-r6/off-exact.log) · [Cold-copy attempt](/home/shaun/.cache/scoreview-t9-r6/off-exact-cold.log)

### Verification

- `npm ci`, Chromium installation, `npm run check`, `npm run build` and `npm run test:manifest` passed. The final check and build reran after orch-deslop. The cleanup kept the fit-specific comment and existing path and removed redundant bookkeeping from the new assertions. [Final check, build and manifest](/home/shaun/.cache/scoreview-t9-r6/build-exact.log)
- The strict typed host passed. The declaration check against exact `23998049` matched 438 reachable declarations with the T9 allowlist. Widening generated bass in a copied declaration failed at `PartRoleBindings.visible`. The comparison without the allowlist also failed. [Passing gate](/home/shaun/.cache/scoreview-t9-r6/declarations-restored.log) · [Bass widening control](/home/shaun/.cache/scoreview-t9-r6/declarations-bass-fault.log)
- The first aggregate run timed out waiting for an existing Chords-off PDF download. The second passed that PDF case and lost the reader page context during a development edit. The final aggregate was launched after the last render and test commits. [First attempt](/home/shaun/.cache/scoreview-t9-r6/validation.log) · [Second attempt](/home/shaun/.cache/scoreview-t9-r6/validation-rerun.log) · [Final run](/home/shaun/.cache/scoreview-t9-r6/validation-exact.log)
- The final `npm run test:validation` exited 0 across all 31 suites, including Harmony, TAB, TAB bake, chunks, layout, API, all 830 PepperScore tests and Chromium PDF. The 30-part PDF export produced three pages. Its longest timer gap was 265 ms against the 500 ms limit. Cancellation was 0, 22 and 16 ms at the three tested points. [Aggregate output](/home/shaun/.cache/scoreview-t9-r6/validation-exact.log)

### Round 6 return

- **Outcome:** Both accepted R3 findings are resolved within the approved scope. Draft #114 is ready for independent review.
- **Verification boundary:** Chromium CSS viewports and digital PDF output. The narrow ensemble still uses the common scale, with finding 3 tracked in S67. Physical devices and paper were outside this check.
- **For GBrain:** Measure regular spacing when an encoded layout has no break. Fit margins and notation together within the actual width beside the controls.
