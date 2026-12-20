# Handoff: 0034-t9 — Accompaniment TAB (lead → Codex)

- **Date:** 2026-12-20
- **Type:** dispatch · Kind ui · Risk high
- **Ledger:** 0034 · **Spec:** [timed harmony](../specs/0034-timed-harmony.md#accompaniment-tab) ("Accompaniment TAB" and "Repeats") · **Plan:** [T9](../plans/0034-timed-harmony.md), approved blob 9fff19cf17ada22e69e5b5d5322c1d1bacfe6475
- **Branch:** orch/0034-t9-chords-tab · **Worktree:** created by T3
- **PR:** draft against main
- **Base commit:** 23998049ff2c6fe83ef40ad38f72ac98f31f507a. Branch from the dispatch commit named in your brief.
- **Port (if running a server):** 5549
- **Status:** open · round 2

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

---
## Receiver ack

<!-- Fill in first and commit on your branch. -->

Verified the dispatch commit `670930d4c7e6cc8028de45237af3bb544f1213a4` and approved plan blob. I will first test a private Chords TAB staff through the real reader and PDF paths, including the forced-chunk count. If the proof passes, I will use T5’s resolved visits for screen and print TAB, with independent visibility settings and pass labels. If the proof needs a reserved renderer edit, I will return the smallest required change. No open questions at dispatch.

Round 2: merged the approved amendment at `b6c27b13` and verified its plan blob. I will register the standalone TAB in the existing worker plan, use the five authorised screen planner changes, and verify the feature against `23998049`. No open questions.
