# 0034-t4 — Twelve profiles and written references (Codex → lead)

- 2026-12-20 · Return · [Dispatch and acknowledgement](2026-12-20-0034-t4-profiles--lead-to-codex.md)
- [Plan T4](../plans/0034-timed-harmony.md) · [Timed harmony spec](../specs/0034-timed-harmony.md#accompaniment-extension-contract) · [Part Roles](../specs/0034-part-roles.md)
- Branch `orch/0034-t4-profiles` · Worktree `/home/shaun/.t3/worktrees/ph-vexflow-view/t3-8f9104b9-501a8827e27305ed` · [Draft PR #110](https://github.com/pepperhorn/ph-scoreview/pull/110)
- Dispatch `ed7eced1ac077b0922c3395b8c26e25a57f46bbc` · Ack `68755cd` · Round 1 implementation `f9253f91ed56b7a599cb6f014988cda45d05197b` · Initial full-validation candidate `0d4b9ed9353940a5674bea7dff6bd30fd600c98d`

## Outcome

Round 2 fixes the reference spelling regression and passes local verification. The new head needs independent review and CI.

## Goal and scope

Twelve profiles fit the displayed melody by phrase and draw the silent reference in the same written pitch and key on screen and in PDF. The piano reference uses a bass clef. The patch is within T4's owned paths and the two handoffs.

## Decisions for merge review

- The host owns cross-session profile preferences. Reload uses the current profile even when a saved switch exists. A notation pick on the profiled melody overrides the profile for the session and changes notation only. Without a profile the instrument pick changes sound too. Profile or document changes and arrangement, edition or revision changes clear the session pick. Removing the profile restores the saved notation switch.
- With a profile active, a pick on one staff of a grand staff applies to that staff only. As written on a piano-sourced melody gives a treble reference. Choosing Piano gives the bass-clef left-hand reference.
- `rangeLevel` without `profile` does nothing. With a profile, the level falls back to the reader setting and then intermediate.
- The ukulele profile ignores a custom four-string tuning and uses fixed G4–C4–E4–A4 courses. The profile uses the existing phrase fitter and has no saved instrument value.
- Select the stack at concert pitch. Move its interval letters with the displayed label's root. Use the authored spelling when the melody staff keeps its spelling, and the resolved key when it respells. An in-stack slash tone takes its spelling from the label's bass. An impossible stack reports the source event through `onMixChange` when the screen or print requests a reference. Its chord label and backing continue.

## Proof of done

Environment for candidate checks is Linux WSL2, Node 26.12.0, npm 11.20.0, Playwright 1.63.0 and Chromium 153.0.8010.12. The browser fixtures run in full reader chrome at 1280 × 820 with reduced motion. The focused proof and dispatch parity comparison ran on `6cfabf3`. The earlier validation run used `0d4b9ed`. The parity baseline was the dispatch SHA.

| Criterion | Check and result | Evidence |
| --- | --- | --- |
| Twelve profiles and phrase fit | Pass | Independent range, pitch, key, slash spelling, clef and TAB expectations for all twelve. The ukulele checks cover C4 and the upper limit at all three levels and shift a phrase as a unit. |
| Selector ordering and independent bass | Pass | F7 concert 57 60 63 65 and written 59 62 65 67. G7/F concert 55 59 62 65 and written 57 61 64 67. Both keep F2 bass. Tenor A♭ augmented → 44 48 52 first and 56 60 64 after F7. Piano F/C → 48 53 57. Advanced trumpet C(add9)/E → 64 67 74 84. |
| Piano LH and out-of-range diagnostic | Pass | Checked all three taught limits, preserved an authored C2 left hand and omitted the C(add9) stack while retaining its label and full backing schedule. |
| Written screen and PDF | Pass | In Chromium, compared trumpet G7 and A7/G and piano F/C staff clef glyphs, key signatures, notehead positions, accidentals and labels with the engraving used by the downloaded PDF. Raised the key two semitones and restored it. Bass moved F2 → G2 → F2. |
| TAB eligibility and solver limits | Pass | Ukulele shows Both and produces the re-entrant TAB staff. Violin G3 and cello C2 resolve as opens. Above-chart violin and cello and above-fret guitar keep the existing unplayable result. |
| Overlay and whole-record preservation | Pass | Seeded a saved alto switch, loaded trumpet, chose As written, reloaded trumpet, chose trombone, reloaded tenor, changed the profile live, replaced the document with the same arrangement identity, triggered pagehide while a pick was active, then removed the profile. The saved parts object always matched. On `6cfabf3`, an As written pick for the sibling staff also preserved the melody’s saved switch. |
| Level precedence, rejected requests and native audio | Pass | Explicit beginner, reader advanced, then default intermediate on a concert-basis score. Unknown profile and unknown level each disable accompaniment and keep four melody events. Native held notes and transport continue while switching trumpet to clarinet. |
| Event and T3 parity | Pass | The same fixture on dispatch and candidate produced byte-identical JSON for saved parts, mixer state, source playback events, screen and print engraving, and extracted PDF text. SHA-256 `306dceaff807383dc7f4d298d74dd889e6d3919ca07d4bd20ef3791cc0234897`. Profile changes preserve all event pitches, start and end times, and authored harmony sequences at the same transposition. |
| Declarations and scope | Pass | Dispatch declares 52 root, 23 audio and 28 instruments exports. The candidate adds the root type only. The gate compares 394 reachable declarations and rejects extra exports and member changes in either direction. The typed host accepts the T4 fields and rejects T5/T6 fields. The branch diff includes only T4 files and handoffs. |

## Negative controls

Ran each fault by itself in a disposable Linux archive of `d9bedd3d4df12cf9c96694b95139f76412f09a68`. The later commit fixes only TAB tuning and strengthens the native browser check. The selector and clef sources match between those commits. The table gives the expected assertion and the restored result.

| Fault | Expected failure and observed result | Restored check |
| --- | --- | --- |
| Prefer inversion when root fits | The feasible-root unit assertion expected 60 64 67 and got 64 67 72. | Pass · 60 64 67. |
| Skip movement | The shared-voices movement assertion expected 56 60 64 and got 44 48 52. | Pass · 56 60 64 after F7. |
| Raise beginner piano LH ceiling | The G-major stack assertion expected 50 55 59 and got 55 59 62 after raising C4 to D4. | Pass · 50 55 59. |
| Remove the octave span guard | The C(add9) assertion expected no stack and got 48 52 55 62. | Pass · no stack. |
| Force reference treble clef | Chromium expected piano bass glyph E062 and got treble E050. | Pass · E062 on the restored archive. First restoration timed out booting Chromium. The isolated rerun passed at load 25.35. |

The sibling regression failed on the archived `d9bedd3` implementation when As written on the left hand cleared the saved cello switch on the profiled right hand. On `6cfabf3`, the same pick cleared the left-hand switch and preserved the entire right-hand record.

## Declaration gate

Declaration baseline `ed7eced1ac077b0922c3395b8c26e25a57f46bbc`. The cumulative allowlist is root export `AccompanimentProfile` (the twelve profile names), optional `Accompaniment.profile?: AccompanimentProfile` and optional `Accompaniment.rangeLevel?: RangeLevel`. Generated the dispatch declarations with the package's `tsconfig.build.json` and compared them with the candidate build using [harmony-declarations.mjs](../../validation/harmony-declarations.mjs). Compiled [harmony-contract.ts](../../validation/harmony-contract.ts) as a strict TypeScript consumer against the candidate build.

## Initial verification

`npm ci` and Chromium install passed. Root check, build and manifest passed on `0d4b9ed`. The full validation command passed through the reader and editor unit suites (780 and 295 tests) and stopped at the editor browser redraw check. The resumed run and isolated retries covered 30 of its 31 suites on that commit. All three CI jobs passed on reviewed head `2f74193ef80326a538fd73b7bc9f57efdebaf0cb`. Chromium ran full validation and closed the local editor redraw gap for that head. [Round 1 review](https://github.com/pepperhorn/ph-scoreview/pull/110#pullrequestreview-6427698447).

The cleanup fixed a sibling-staff pick that could erase the profiled melody’s saved switch. On `6cfabf3`, root check, build, manifest, API, instrument switch, declaration comparison, the strict typed host, and all four focused reader checks passed. The focused reader checks included downloaded PDFs.

Local evidence is in `/tmp/ps-t4-post-deslop-focused.log`, `/tmp/ps-t4-post-deslop-api-switch.log`, `/tmp/ps-t4-validation1.log` and the per-suite `/tmp/ps-t4-resume-*.log` and retry logs. The [profile fixture](../../validation/fixtures/harmony/profiles.musicxml), [reader assertions](../../validation/harmony-reader.mjs), [selector tests](../../packages/pepperscore/src/lib/harmony/profile-reference.test.ts) and [profile melody tests](../../packages/pepperscore/src/lib/instrument-view.test.ts) reproduce the checks.

Timing attempts used the repository budgets.

| Check | Run | Result |
| --- | --- | --- |
| Harmony | Initial standalone on `d9bedd3`, load above 50 shortly before failure | Fail · Third legacy reference toggle observed at 4.05 s against the 4 s limit. |
| Harmony | First full validation on `0d4b9ed`, starting load 22.86 | Pass · The two visible toggles occurred at 1.42 and 1.87 s. |
| Clef control restoration | Disposable `d9bedd3` archive, first restore during the high-load window | Fail · Chromium timed out waiting for the fixture to boot. |
| Clef control restoration | Same restored archive, isolated at load 25.35 | Pass · Trumpet and piano screen and PDF checks passed. |
| Editor browser | Full validation on `0d4b9ed`, end load 29.10 | Fail · Maximum redraw 1,301 ms against 800 ms. |
| Editor browser | Isolated retry on `0d4b9ed`, start load 26.21 | Fail · Maximum redraw 946 ms against 800 ms. |
| Large score | Resumed validation on `0d4b9ed`, start load 26.59 | Fail · Next-system highlight took 1,382 ms against 500 ms. See [S48](../wip/LEDGER.md#suggestions). |
| Editor browser | Second isolated retry on `0d4b9ed`, start load 15.95 | Fail · Maximum redraw 893 ms against 800 ms. |
| Large score | First isolated retry on `0d4b9ed`, start load 14.77 | Fail · Largest import task 204 ms against 200 ms. |
| Large score | Second isolated retry on `0d4b9ed`, start load 19.45 | Pass · 126 ms largest import task and 303 ms next-system highlight. |
| PDF | Resumed validation on `0d4b9ed`, start load 16.58 | Pass · Overlay, pitch raster, page model and composition. Fail · Large PDF timer gap 539 ms against 500 ms. |
| PDF stress | Isolated `PDF_LARGE_ONLY=1 npm run test:pdf` on `0d4b9ed`, start load 21.52 | Pass · Same 30-part fixture, three pages and a 365 ms maximum gap. |
| Harmony | After sibling fix on `6cfabf3`, load reached 50.19 | Fail · Legacy first attack at 2.058 s against 2 s ± 0.02 s. |
| Harmony | Isolated retry on `6cfabf3`, start load 25.59 | Pass · Exit 0. The two visible toggles occurred at 2.37 and 3.47 s. All four T4 browser checks passed. |
| Editor browser | `6cfabf3` | Not run · Both isolated retries on the earlier candidate missed the budget. The host load rose again during the final harmony rerun. |

## Round 1 changes and proof

[Round 1 review](https://github.com/pepperhorn/ph-scoreview/pull/110#pullrequestreview-6427698447) covered `2f74193ef80326a538fd73b7bc9f57efdebaf0cb`. This round accepts all four findings. The fixed-value browser assertions ran on Chromium 153 on Linux WSL2. [Reader tests](../../validation/harmony-reader.mjs).

| Finding | Failure on reviewed code | Result on `f9253f91ed56b7a599cb6f014988cda45d05197b` |
| --- | --- | --- |
| Enharmonic reference | Concert B on alto drew G♯–B♯–D♯. Concert F♯ on trumpet and C +6 on alto failed their fixed reference-letter assertions. The concert E♭ control passed. | The moved staves use the resolved written key for their reference stacks. The tests cover A♭/B♭ on alto and trumpet, E♭/F on alto, and the F/B♭ flat-side control. The accidentals, staff positions, slash labels and exported PDF agree. Playback schedules match the omitted-profile runs. |
| Key change inside the reference bar | At the second bar in F → D → E♭, the reference drew an inline four-sharp trumpet signature and an inline two-sharp piano signature. | The reference key goes in the between-measure score definition. Trumpet shows G → E → F and piano LH shows F → D → E♭ with one signature for the new key and no inline signature. Verified on screen, through forced chunk boundaries and in exported PDFs, including guitar TAB Both and TAB with its notation staff hidden. The unit test also hides the anchor without a TAB replacement and verifies the remaining definition. |
| Second staff in minimal chrome | In a profiled grand staff the Trumpet button reported `aria-pressed=false` because the picker targeted the upper staff. | The visible profiled staff represents its source part in the compact picker. Choosing Trombone on the second staff changes its reference, clef and label and leaves the recorded schedule equal. |
| Diagnostic visibility | A piano C(add9) reference diagnostic appeared with the reference turned off. | Selection runs only for an effective screen or print reference. The test covers screen, print-only, practice print with a hidden melody, and removal. Sounding events stay equal. |
| Declaration gate | The old script required the base to lack `AccompanimentProfile`. | The allowlist is task data. `t4` verifies exactly the three additions against `ed7eced1`. `none` compares with the already-T4 reviewed build. The script carries usage instructions. |

The position of the reference in TAB Both is deferred.

Root `npm run check`, `npm run build`, `npm run test:manifest`, `npm run test:harmony`, `npm run test:api`, `npm run test:instrument-switch`, `npm run test:tab`, `npm run test:transpose` and `npm run test:pdf` exited 0. The selector and reference-boundary unit suites passed 11 tests. Both declaration comparisons and the strict typed host passed. An injected optional `Accompaniment.future` member failed the declaration comparison.

The omitted-profile fixture produced identical JSON against dispatch `ed7eced1`, covering downloadable PDF text and engraving, screen engraving, playback schedule, mixer state and saved parts. SHA-256 `306dceaff807383dc7f4d298d74dd889e6d3919ca07d4bd20ef3791cc0234897`.

All five original controls ran again in a disposable `f9253f9` archive. Each exited 1 on its intended assertion, then 0 after restoration. The selectors reproduced the values in the earlier table. The clef control drew E050 in place of E062 and the restored screen and PDF checks passed.

The `orch-deslop` pass tightened the review prose. The handoff and PR comment use the tested code above. Scope, whitespace and handoff links passed after the prose edit.

The requested suites passed on their first round 1 attempt. The 30-part PDF fixture took 12,546 ms to export three pages, with a 163 ms maximum timer gap against the 500 ms budget. Local logs use `/tmp/ps-t4-r1-verify-*.log`, `/tmp/ps-t4-r1-build.log`, `/tmp/ps-t4-r1-red-*.log` and `/tmp/ps-t4-r1-controls.log`.

## Round 2 spelling and proof

[Round 2 review](https://github.com/pepperhorn/ph-scoreview/pull/110#pullrequestreview-6427939160) identified a regression on `bfd755f728587f63a33c58e0a52976cfeae2dda5`. The reference respelled every root from the key. The melody and label retain authored spellings when the staff has no pitch move or key flip. The reference now shares the engraving pass's decision and key plan. It moves the chord's letters with the displayed root and spells an in-stack slash bass as shown in the label. The selected MIDI pitches and sounding schedule match the baseline.

The candidate was `90b3a4ad79ff453bda66dc21224eb10b30fe68cd`. Checks ran on Linux WSL2, Node 26.12.0 and npm 11.20.0. Browser checks used Playwright 1.63.0 and Chromium 153.0.8010.12. The screen and exported PDF fixture used the full reader at 1280 × 820.

| Check | Reviewed head | Candidate |
| --- | --- | --- |
| [Fixed spellings](../../packages/pepperscore/src/lib/harmony/reference-spelling.test.ts) | Fail · Nine fixed assertions failed. E♭ in G showed D♯–F𝄪–A♯, F♯dim7 in E♭ became a G♭ stack, and the E7/A♭ label had a G♯ in the stack. The F control for a B♭-written source passed. | Pass · E♭ and B♭7 on piano and flute, F♯dim7, trumpet from a B♭-written source, trumpet and alto concert views, and the E7/A♭ slash. |
| Root, slash and MIDI sweep | Fail · 513 mismatches in 25,920 comparisons. | Pass · 25,920 comparisons, zero mismatches, Vitest sweep 1.47 s. Covers 30 major and minor signatures, three source bases, four profiles, written and concert requests and six chord cases per view. Transposition covers 0, +1, +6 and −2, with flips at 0 and +6. Expected root and slash names come from the MEI spelling pass's label. |
| [Piano E♭ in G on screen and in the PDF](../../validation/harmony-reader.mjs) | Fail · The screen showed D3–F3–A3 letter positions under E♭. A separate export-only check in an archive found those same wrong positions with sharp, double-sharp and sharp glyphs. | Pass · The screen shows E♭3–G3–B♭3. The exported PDF matches its positions and accidentals and passes the export-only check for those bass-clef positions and the two flats. The playback schedule matches the run without a profile. |
| Unit suites | Covered by the red spelling checks above. | Pass · 22 tests across spelling, selector and reference engraving. |
| Check, build and manifest | Not run in this round. | Pass · All three workspaces type-check, the demo builds, and the manifest verifies 128 local packs and 16 icons. |
| Browser suites | Not run in full in this round. | Pass · Harmony, API, transpose, instrument switch, TAB and Chromium PDF each exited 0 on the first attempt. Harmony also passed the round 1 spelling and projection cases. |
| Public declarations and strict typed host | Dispatch baseline `ed7eced1ac077b0922c3395b8c26e25a57f46bbc`. | Pass · The `t4` allowlist above is exact across 394 reachable declarations. The strict typed host compiles. |
| Omitted-profile parity | Dispatch baseline `ed7eced1ac077b0922c3395b8c26e25a57f46bbc`. | Pass · Screen and PDF engraving, extracted PDF text, schedule, mixer state and saved parts are byte-identical. SHA-256 `306dceaff807383dc7f4d298d74dd889e6d3919ca07d4bd20ef3791cc0234897`. |

The five original controls ran in a disposable archive of `90b3a4a` in the same environment. Each fault exited 1 at its expected assertion. Each restored check exited 0 on its first attempt.

| Fault | Failure | Restored pass |
| --- | --- | --- |
| Prefer inversion | 64, 67, 72 replaced the feasible root stack. | 60, 64, 67. |
| Skip movement | 44, 48, 52 replaced the nearer stack after F7. | 56, 60, 64. |
| Raise beginner piano LH ceiling | 55, 59, 62 exceeded the approved ceiling. | 50, 55, 59. |
| Remove span guard | C(add9) drew 48, 52, 55, 62. | No reference stack. |
| Force treble clef | Piano LH drew E050 in place of E062. | The screen and exported PDF drew E062. |

Every timed suite passed on its first attempt. The Chromium PDF run started at load 2.63. The 30-part fixture exported three pages in 11,427 ms with a 206 ms maximum timer gap against the 500 ms budget. Local logs use `/tmp/ps-t4-r2-verify-*.log`, `/tmp/ps-t4-r2-red-*.log`, `/tmp/ps-t4-r2-pdf-fixed-*.log`, `/tmp/ps-t4-r2-declarations.log`, `/tmp/ps-t4-r2-parity.log` and `/tmp/ps-t4-r2-controls.log`.

The `orch-deslop` pass scoped the round 1 spelling claim to moved staves and tightened the handoff and PR comment. The tests cover code at `90b3a4a`. Scope, whitespace and handoff links passed after the prose edit.

GBrain project context: `projects/scoreflow-music-reader/timed-harmony-0034`.
