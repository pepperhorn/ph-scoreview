# Handoff: 0034-t9 — Accompaniment TAB (Codex → lead)

- **Date:** 2026-12-20
- **Type:** return
- **Ledger:** 0034 · **Spec:** [Accompaniment TAB](../specs/0034-timed-harmony.md#accompaniment-tab) · **Plan:** [T9](../plans/0034-timed-harmony.md#t9--accompaniment-tab)
- **Branch:** `orch/0034-t9-chords-tab` · **Worktree:** created by T3
- **PR:** draft against `main`. The PR body links this return.
- **Base commit:** `670930d4c7e6cc8028de45237af3bb544f1213a4`
- **Port:** 5549
- **Status:** blocked

## Goal

Use the Chords track's resolved strings and frets in one independently selectable TAB staff on screen and in print. The plan requires a successful staff-count proof before feature work.

## Context you need

- [Dispatch and receiver acknowledgement](2026-12-20-0034-t9-chords-tab--lead-to-codex.md)
- [T5 return and card fixtures](2026-12-20-0034-t5-shapes--codex-to-lead.md)
- GBrain project context `projects/scoreflow-music-reader/timed-harmony-0034`

## Scope

- **In:** A reproducible [proof runner](../../validation/harmony-tab-proof.mjs) and the two handoffs.
- **Out:** T9 feature code, the README follow-up, frames, consumers, publishing and versioning.
- **Protected:** The reserved renderer files and their tests, saved-file schema, ledger, plan and spec.

## Open question

Can T9 take a narrow exception for [render.ts](../../packages/pepperscore/src/lib/render.ts#L237) after 0036 coordination? The smallest required renderer change is to let `planStaves` add one independent Chords TAB to its screen staff count in every melody view. Count it separately from the melody TAB additions, which currently enter that count only in Both. The same view will need to permit an empty authored staff selection when Chords is visible so the fallback cannot draw a hidden melody.

The worker can use the existing generated-TAB count if the private TAB plan represents the standalone staff as a generated entry. The proof registers one such entry for the last case and the unmodified worker counts all five staves. A separate view field would need a worker count change instead.

## Proof of done

The runner uses the real PepperScore reader, screen worker, Export PDF overlay and PDF worker on Chromium. Its Vite transforms run only in the proof server. They supply one fixed four-string group starting on beat 2 after a quarter space, enable the Chords-only print fixture through the existing overlay, and log the count received by the existing chunk planner. The source MusicXML contains the authored parts and harmony. The proof staff enters only the engraving view.

| Fixture | Screen staff order | Downloaded PDF staff order | Forced chunk count |
| --- | --- | --- | --- |
| Notation | 1, 2, 90 | 1, 2, 90 | 2 of 3 |
| Notation and silent reference | 1, 2, 90, 3 | 1, 2, 90, 3 | 3 of 4 |
| Melody TAB in Both | 1, 101, 2, 90 | 1, 101, 2, 90 | 3 of 4 |
| Both and silent reference | 1, 101, 2, 90, 3 | 1, 101, 2, 90, 3 | 4 of 5 |
| Chords alone in print | 1, 2, 90 | 90 | 2 of 3 on screen |

For each case the screen SVG and final PDF render contained frets 0, 2, 3, 1 in physical course order 4, 3, 2, 1. The downloaded PDFs contained the fret numerals. The proof set a 12 staff-measure budget. The notation case scheduled six one-bar systems in the first chunk, which takes 18 staff-measures across the three engraved staves before overlap. The expected chunk fits four systems.

A 161-measure Endless fixture drew five staves and put 120 bars in the first system instead of 96 at the 480 staff-measure target. Registering the staff in both `TabPlan.added` and `TabSpec.generate` made the worker see five staves in the separate notation fixture, with three authored staves and the reference. The screen still scheduled 120 bars. At five staves that system alone is 600 staff-measures. This is the remaining failure with the existing worker count.

Local proof artifacts:

- [390 px screen](/tmp/scoreview-t9-proof.rqpFoK/both-no-reference.png)
- [1280 px screen](/tmp/scoreview-t9-proof.rqpFoK/both-with-reference.png) (the reference continues below the viewport)
- [PDF with melody TAB and reference](/tmp/scoreview-t9-proof.rqpFoK/both-with-reference-print.png)
- [Chords-only PDF](/tmp/scoreview-t9-proof.rqpFoK/chords-alone-print.png)

## Verification and attempts

```sh
npm ci --fetch-retries=1 --fetch-timeout=20000 && npx playwright-core install chromium
node --check validation/harmony-tab-proof.mjs
node validation/harmony-tab-proof.mjs /tmp/scoreview-t9-proof.rqpFoK
git diff --check main...HEAD && git diff --stat main...HEAD
```

- The initial setup was interrupted during the turn cutoff. The next turn found no installer and no Vite binary. The retry installed 378 packages, then the Chromium install command exited 0.
- Proof attempt 1 was stopped after Vite reloaded on dependency discovery. Attempt 2 timed out on the phone's collapsed PDF control. Attempt 3 reached PDF export and failed an assertion that assumed SVG text contained consecutive digits. Attempt 4 stopped when the Vite HTML hook ran after inline module extraction. Attempt 5's fixture lacked an explicit melody role for generation. Attempt 6 read a later PDF page that omitted the first-page staff label. Attempt 7 reached all fixtures and reproduced the two counting failures. Attempt 8's stricter PDF collector tried to read a worker SVG without measures. Attempt 9 reproduced the counting failures after that collector was corrected and the proof was reviewed with orch-deslop. Every file in the proof diff is within the dispatch scope. No timing limits changed.
- Attempt 9 exited 1 at `Screen and forced chunk budgets count the Chords TAB once`, after all five screen and downloaded PDF checks passed. The complete output is in [attempt 9](/tmp/scoreview-t9-proof.rqpFoK/attempt-9.log). All nine logs are in the same directory. Syntax and diff whitespace checks passed.

## Return

- **Outcome:** blocked at the proof-first gate.
- **Commits:** Receiver acknowledgement `41813c1`, proof `f204ad1`, followed by this return.
- **What changed:** The branch adds the proof runner and handoffs. It has no production edits.
- **Decisions made:** The proof supplies a synthetic fret group in the view. It exercises the worker's existing TAB count as a second case to isolate the screen seam. The print-only case bypasses the no-authored-staff guard in the proof overlay and hides every authored staff in its print request.
- **Not checked:** T5 card and fallback parity, visibility and print combinations at the public API, screen-only Chords, T9 repeat passes and two-pass screenshots, audio and cursor parity, persistence, the feature negative controls, the declaration gate, and the remaining feature suites. They follow a passing proof. The forced-chunk failure is an observed budget mismatch with the proof fixture. It does not depend on a deliberately broken production variant.
- **For GBrain (lead to promote):** The private TAB route can count the worker staff via the existing TAB plan. The screen renderer needs a separate count outside the melody's Both view.
