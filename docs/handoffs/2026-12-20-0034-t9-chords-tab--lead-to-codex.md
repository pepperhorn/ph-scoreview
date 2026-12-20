# Handoff: 0034-t9 — Accompaniment TAB (lead → Codex)

- **Date:** 2026-12-20
- **Type:** dispatch · Kind ui · Risk high
- **Ledger:** 0034 · **Spec:** [timed harmony](../specs/0034-timed-harmony.md#accompaniment-tab) ("Accompaniment TAB" and "Repeats") · **Plan:** [T9](../plans/0034-timed-harmony.md), approved blob 9fff19cf17ada22e69e5b5d5322c1d1bacfe6475
- **Branch:** orch/0034-t9-chords-tab · **Worktree:** created by T3
- **PR:** draft against main
- **Base commit:** 23998049ff2c6fe83ef40ad38f72ac98f31f507a. Branch from the dispatch commit named in your brief.
- **Port (if running a server):** 5549
- **Status:** open · round 6

## Goal

When an app uses chord cards, it can also show the second player's TAB under the melody, on screen, in print or both. The TAB shows the exact strings and frets that play. Where repeats use different fingerings, both appear, labelled by pass. It is off by default.

## Context you need

- The plan's T9 section is the task. The spec section holds the placement, label, pass and missing-shape rules. Use both verbatim.
- **Proof first.** Follow the plan's "Proof first" step before building the feature, and commit the proof separately. If the projection needs one of the four reserved files, stop, name the smallest edit in the return handoff, mark it blocked and finish. That is a useful result.
- T5 already resolves each visit: [T5 return](2026-12-20-0034-t5-shapes--codex-to-lead.md), lib/harmony/{cards,card-key,backing}.ts. Draw from those records and never resolve shapes a second time.
- GBrain: projects/scoreflow-music-reader/timed-harmony-0034.

## Scope

- **In:** plan T9 only. The one public change is that `bindings.generated.chords` may set `visible: true` and `print: true` with a card voice.
- **Out:** frames and `frameMode` (T6), other public fields, generated bass display, the suggestions table, 0031, consumers, dependencies, version bumps, publishing.
- **Files you own:** the plan's T9 Owns list, this handoff's ack and your return handoff.
- **Do not touch:** packages/pepperscore/src/lib/{verovio-runtime,verovio.worker,verovio-protocol,render}.ts and adjacent tests (reserved for 0036), the saved-file schema, the ledger, the spec and the plan.

## Acceptance criteria

- [ ] The proof passes through the real screen and PDF entry points, with the staff counted once in the screen layout and the forced-chunk budget.
- [ ] Every T9 acceptance item in the plan, each with its expected value written independently.
- [ ] `visible` and `print` off equals the dispatch commit on screen, in print, in audio and in saved records.
- [ ] With piano, or on generated bass, `visible: true` and `print: true` are refused as today.
- [ ] The declaration gate passes with only the T9 widening, and fails if generated bass widens too.

## Verify with

```bash
npm ci && npx playwright-core install chromium
npm run check && npm run build && npm run test:manifest
npm run test:harmony && npm run test:tab && npm run test:tab-bake && npm run test:pdf
npm run test:chunks && npm run test:layout && npm run test:api
npm run test:pepperscore
node validation/harmony-declarations.mjs BASE_DIST CANDIDATE_DIST t9
git diff --check main...HEAD && git diff --stat main...HEAD
```

GitHub CI covers the full validation suite. Attach screenshots of the narrow screen, the wide screen and a printed page with a two-pass repeat to the return, stored outside the repo and linked by path.

**Must not break:** the sound, the cursor, the melody's own TAB, the silent chord reference and its placement.

**Negative controls:** those in the plan, one at a time on a disposable copy. Record the failing assertion, then the pass after restoring. Never commit a fault.

## Known gotchas / decisions already made

- One small README fix rides along: in "Encode the card", the sentence about a finger on a muted string should say "a muted or open string". The validator already rejects both ([#113 R1](https://github.com/pepperhorn/ph-scoreview/pull/113#pullrequestreview-6429486033), finding 2).
- Rebuild before testing a PDF change, since the PDF suite serves built output.
- This machine is often heavily loaded and its GitHub connection drops now and then. Never change a threshold or stop other projects' processes. Rerun a timing-only miss alone, and record every attempt.

## Open questions

None blocking.

## Round 2: plan amendment

The proof returned blocked on [#114](https://github.com/pepperhorn/ph-scoreview/pull/114) at 813ccde. The return is accepted. The plan's T9 section now records the result and adds four amendment items: "Standalone staff", "Chords alone", "Screen staff plan" and "Count checks". "Screen staff plan" lets T9 edit packages/pepperscore/src/lib/render.ts for five named points. That replaces "Do not touch" above for render.ts only. The three verovio files stay reserved. The amendment is approved. Continue on the same branch and PR after merging origin/main. The proof-first step is done, so build the feature. The comparison base for parity and the declaration gate stays 23998049ff2c6fe83ef40ad38f72ac98f31f507a.

## Round 3: review R1 fixes

Review R1 of 7495125 asked for changes: [review](https://github.com/pepperhorn/ph-scoreview/pull/114#pullrequestreview-6429893161). Every finding is accepted, including the non-blocking ones. The plan's T9 item "Review R1 corrections" says how to fix each one, and wins over earlier T9 items where they differ. It is at plan blob afd8bb9fa3bf9234d0af6edfd52889873ef1be4c.

- Merge origin/main into the branch first, then read that item and the review in full.
- Do the spacing first. If Verovio can't hold the gaps from the shared view without a reserved edit, stop and return blocked with the smallest edit that would.
- render.ts gets the sixth point in that item and nothing beyond the six.
- Replace suite assertions that lock in the old labels or staff order. Don't loosen any other check or threshold.
- The comparison base for parity and the declaration gate stays 23998049ff2c6fe83ef40ad38f72ac98f31f507a.
- The reviewer's failing scores are described in the review. Its images are in /home/shaun/.cache/scoreview-t9-review-r1/art, for comparison.
- Save new images outside the repo, not in /tmp, and link them from the return: two and four changes in the first bar at 390 px, 1280 px and in the PDF, a piano pass, twelve passes, a second part under the melody, and a Chords-only page with a missing shape.
- Update the return handoff and the PR body. Push, and leave the PR as a draft. A fresh reviewer will check the result.

## Round 4: line layout

The round 3 return at af672a12 is acknowledged. Staff order, practice, mixer and chord names are kept for the next review. The spacing works, but the lead's check found that Chords on leaves lines unjustified and at different stave sizes, in an ordinary song too. Part of the cause was the lead's own wording in round 3, so this isn't a fault in how you followed it.

- The plan item is "Line layout (second amendment, 2026-12-20)", inside T9's "Review R1 corrections". It wins over "Room for alternatives" and "PDF". Plan blob 3d2d1f495fa76db75fff46e23bf0bc88d7fd2f99.
- Merge origin/main first. Change only what that item needs, and keep the round 3 fixes for the other findings.
- Images of the problem are in /home/shaun/.cache/scoreview-t9-lead/art, made by /home/shaun/.cache/scoreview-t9-lead/lead-song.mjs. The script is a starting point only. It lacks a hidden repeat baseline and measures the wrong right edge, so write the plan's checks in the harmony suite.
- If a size target can't be met, return with the size you reached and the reason. Don't lower the target.
- Save new images outside the repo, not in /tmp: both ordinary songs at 390 and 1280 px with Chords on and hidden, the two- and four-change bars at both widths, and the PDFs.
- Rerun check, build, manifest and every suite in "Verify with" on the final code, plus the new negative controls and any round 3 control whose code changed. Look at every image yourself before you hand back.

## Round 5: measured lines

The round 4 return at 10db4af is acknowledged. [Review R2](https://github.com/pepperhorn/ph-scoreview/pull/114#pullrequestreview-6430729373) asked for changes. It confirms review R1 findings 2 to 8 as resolved, so keep that work.

- The plan item is "Measured lines (third amendment, 2026-12-21)", inside T9's "Review R1 corrections". It wins over earlier T9 items where it differs. Plan blob 3340454e01fa3fd0820aef1e7697daf55142d74f.
- Merge origin/main first. Reproduce the fault before you fix it: `denseScore(2)` and `denseScore(4)` with the silent reference at 390 px. The lead's measuring script is /home/shaun/.cache/scoreview-t9-lead/lead-dense.mjs, and the reviewer's images are in /home/shaun/.cache/scoreview-t9-review-r2.
- The next code review is the last one before this goes to the human. Before you hand back, try to break the layout yourself with scores the suite doesn't have: the reference on and off, two to six parts, lyrics, key changes, 150% and 200% zoom, explicit bars, and 320, 390, 768 and 1280 px. Look at every image. Report what you tried, including anything that still fails.
- Measure the time the natural-width passes add before first paint on a 240-bar, two-part score, and on one large enough to be chunked. Compare with 10db4af and with Chords hidden.
- Save new images outside the repo, not in /tmp: the dense fixtures with the reference on and off at 390 px, list markers at 390 px, the later-line case, and one PDF with a piano pass.
- Rerun check, build, manifest and every suite in "Verify with" on the final code, plus the new negative controls and any earlier control whose code changed.

## Round 6 — final fixes after independent review 3

The human authorised one extra round on 2026-12-21. The [review of 3afba40](https://github.com/pepperhorn/ph-scoreview/pull/114#pullrequestreview-6431244920) supersedes the round 5 readiness assessment. Keep the approved T9 plan, including measured lines and all size floors. Both corrections fit the existing sixth render.ts allowance. Limit edits to Chords-on Vertical fitting, validation/harmony* and the two T9 handoffs. Leave the reserved files, off path, public declarations and print behaviour alone.

Start from origin/orch/0034-t9-chords-tab at 3afba40db7c8219ebb723e7ea7d1e3f403c436b6 in a replacement worktree. Merge the dispatch commit from main, acknowledge here and commit before implementation. Use orch-fix and orch-deslop. The review scripts under ~/.cache/scoreview-t9-review-r3/h (wrap, phone, songs) are optional reproduction aids. Write independent permanent tests and capture each failure on the broken code first.

1. Accept finding 1. A compact probe underestimates final regular spacing on a single page. Fit the actual drawn width. Keep explicit groupings, allow Auto to drop a bar before unnecessary shrinkage, and remeasure after regrouping. Check one engraved g.system per .score-system, exact written bar membership and correct names and counts under their own line. Exercise 3, 4 and 8 bars with explicit counts and 2–4 bars Auto at 768 and 1280 px, including the eight-quarter-note-bars example and four-bar Auto split. Include lyrics and a two-fingering repeat. Retain natural centring when it fits.
2. Accept finding 2. The 180 px minimum can swallow the page margins. Account for margins after the gutter minimum in the Chords fit and check the actual available width. At 320 px with two, three and six parts and reference off and on, measure both pass markers, frets, repeat dots and horizontal overflow. Require positive clearance and no new sideways scroll. Recheck the 390 px floors and wider layouts.
3. Defer finding 3 to S67. The narrow-screen size follows the common-scale rule. Keep finding 4 as designed because requested zoom caps the safe fit. No changes for either.

Save before and after images outside the repository for the short exercises and narrow repeat. Inspect them. Run the existing verification list and relevant negative controls on the final code. Record exact results, any residual issues and scope audit in the return. Push only to the existing draft #114 branch. No merge of the PR. If a correction needs broader ownership or weaker acceptance, return blocked.

---
## Receiver ack

Round 6 acknowledged. The replacement checkout was clean and the draft branch pointed to `3afba40db7c8219ebb723e7ea7d1e3f403c436b6`. I merged dispatch `0149a00171042f396b67db259839392e5fe907b2` on `orch/0034-t9-chords-tab-r6`.

I will reproduce R3 findings 1 and 2 with permanent assertions, then fix regular-width fitting and the phone gutter on the Chords-on Vertical path. Explicit grouping, Auto regrouping, the common scale and the existing floors govern the fix. S67 covers finding 3. Requested zoom remains a cap for finding 4. I will inspect before and after images, run the named checks and return on draft #114.

GBrain: `projects/scoreflow-music-reader`, `projects/scoreflow-music-reader/timed-harmony-0034`.

Verified the dispatch commit `670930d4c7e6cc8028de45237af3bb544f1213a4` and approved plan blob. I will first test a private Chords TAB staff through the real reader and PDF paths, including the forced-chunk count. If the proof passes, I will use T5’s resolved visits for screen and print TAB, with independent visibility settings and pass labels. If the proof needs a reserved renderer edit, I will return the smallest required change. No open questions at dispatch.

Round 2: merged the approved amendment at `b6c27b13` and verified its plan blob. I will register the standalone TAB in the existing worker plan, use the five authorised screen planner changes, and verify the feature against `23998049`. No open questions.

Round 3: merged the approved amendment and verified plan blob `afd8bb9`. I will verify spacing through the shared engraving view first, then address the staff order, chord labels, practice, mixer and changelog findings. The three Verovio files remain reserved.

Round 4: verified plan blob `3d2d1f4`. I will retain the round 3 placement and role fixes, measure the paired hidden layouts, and use justified lines at a common stave size. If a size target is unreachable within the approved scope, I will report the measured size.

Round 5: verified plan blob `3340454e` after merging the approved dispatch. I will reproduce the reference-on failure, measure the natural width of each required system at its written grouping, and verify the common fit and PDF clearances. The three Verovio files remain reserved.
