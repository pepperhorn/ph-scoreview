# 0034-t4 — Twelve profiles and written references (Codex → lead)

- 2026-12-20 · Return · [Dispatch and acknowledgement](2026-12-20-0034-t4-profiles--lead-to-codex.md)
- [Plan T4](../plans/0034-timed-harmony.md) · [Timed harmony spec](../specs/0034-timed-harmony.md#accompaniment-extension-contract) · [Part Roles](../specs/0034-part-roles.md)
- Branch `orch/0034-t4-profiles` · Worktree `/home/shaun/.t3/worktrees/ph-vexflow-view/t3-8f9104b9-501a8827e27305ed` · [Draft branch against main](https://github.com/pepperhorn/ph-scoreview/compare/main...orch/0034-t4-profiles)
- Dispatch `ed7eced1ac077b0922c3395b8c26e25a57f46bbc` · Ack `68755cd` · Implementation `6cfabf3c38281eb473da9bc8e5379b739a5b1d74` · Full validation and parity candidate `0d4b9ed9353940a5674bea7dff6bd30fd600c98d`

## Outcome

Partial. The T4 acceptance checks passed. The local validation run remains incomplete at the editor browser redraw budget.

## Goal and scope

Twelve profiles fit the displayed melody by phrase and draw the silent reference in the same written pitch and key on screen and in PDF. The piano reference uses a bass clef. The patch is within T4's owned paths and the two handoffs.

## Decisions for merge review

- The host owns cross-session profile preferences. A load uses the current profile even when a saved switch exists. A pick on the melody staff, including **As written**, overrides the profile for the session. Profile or document changes and arrangement, edition or revision changes clear that pick. Removing the profile restores the saved notation switch. The existing saved/host switch drives melody playback throughout.
- The profile level uses the accompaniment value, then the reader setting, then intermediate. The selector uses concert tones. The display applies the written transposition once. An out-of-range reference reports the source event through `onMixChange`. The chord label and backing continue.
- Ukulele uses fixed G4–C4–E4–A4 courses for this profile, including with a different stored four-string tuning. The profile uses the existing phrase fitter and has no saved instrument value. The public contract requires human approval before merge.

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

## Verification and open items

`npm ci` and Chromium install passed. Root check, build and manifest passed on `0d4b9ed`. The full validation command passed through the reader and editor unit suites (780 and 295 tests) and stopped at the editor browser redraw check. The resumed run and isolated retries covered 30 of its 31 suites on that commit. The strict editor browser check remains open.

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

Independent review and the human's approval of the API and merge are pending.

GBrain context came from `projects/scoreflow-music-reader/timed-harmony-0034`.
