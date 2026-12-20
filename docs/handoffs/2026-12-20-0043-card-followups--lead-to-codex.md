# Handoff: 0043 — Chord card and pick follow-ups (lead → Codex)

- **Date:** 2026-12-20
- **Type:** quick
- **Ledger:** 0043 · **Sources:** [#112 review](https://github.com/pepperhorn/ph-scoreview/pull/112#pullrequestreview-6429132944), [#111 R2](https://github.com/pepperhorn/ph-scoreview/pull/111#pullrequestreview-6428904401) (S63) · **Spec:** [0034](../specs/0034-timed-harmony.md)
- **Branch:** orch/0043-card-followups · **Worktree:** created by T3
- **PR:** draft against main
- **Base commit:** b04a8f13b0d4005c37621c618c4136248372eccd. Branch from the dispatch commit named in your brief.
- **Status:** closed · merged 2399804

## Goal

Close the small points the T5 and 0041 reviews left, before T9 edits the same files.

## Files you own

packages/pepperscore/src/lib/harmony/{cards.ts,cards.test.ts}, packages/pepperscore/src/components/PepperScore.tsx, packages/pepperscore/src/styles.css, packages/pepperscore/src/lib/instrument-switch-state.ts and its test, validation/harmony-reader.{html,mjs}, packages/pepperscore/{README,CHANGELOG}.md, this handoff's ack and your return handoff. Nothing else. The four files reserved for 0036 stay untouched.

## Acceptance criteria

- [ ] A bundle object that throws when read (a throwing or revoked `Proxy`, or a throwing getter) is rejected as `Invalid shape bundle` or the existing fixed reason for that case. Nothing throws during render and the melody plays.
- [ ] README lookup key: every `<mode>` except minor counts as major, and a `<fifths>` outside −7 to 7 is ignored. Check both against musicxml-source.ts before writing them.
- [ ] README card entry: a published card with a finger on a muted string is invalid, so the producer leaves it out and lists the gap.
- [ ] The missing-shape status is announced when it appears: keep one empty `role="status"` region mounted in each chrome while card voices are on, and change only its text. No visible change, no empty gap in the layout, and nothing mounted when `chordVoice` is omitted.
- [ ] S63: with an instrument picked under a profile, a change of `accompaniment.rangeLevel` by the app drops as-written octave pins that the new level makes stale, as the same steps do with no profile. Beginner, Advanced, Beginner ends on the same notes, drawn and sounding. The saved parts record is unchanged and there is no extra redraw loop.
- [ ] No public type or export changes. No profile and no `chordVoice` means output identical to the dispatch commit.

## Verify with

```bash
npm ci && npx playwright-core install chromium
npm run check && npm run build && npm run test:manifest
npm run test:pepperscore
npm run test:harmony
npm run test:instrument-switch
npm run test:api
npm run test:css
node validation/harmony-declarations.mjs BASE_DIST CANDIDATE_DIST none
git diff --check main...HEAD && git diff --stat main...HEAD
```

Write the failing case first for the throwing bundle, the status region and S63, and show each failing on the dispatch commit. GitHub CI covers the full validation suite. Rerun a timing-only miss alone, record every attempt, and never change a threshold.

---
## Receiver ack

I will make unreadable card bundles fall back without interrupting melody playback, keep the card status live across updates in both chromes, and expire stale session-pick octave pins when the host changes the range. I will verify the README rules against the parser and card validator, and show each regression failing at the dispatch commit before changing production code.

I will edit only the owned files, compare declarations to a separate build of `f079e34821e8931e6a2179e1fe49b1efbc7f896d`, and return a draft PR against main. No open questions. GBrain context: `projects/scoreflow-music-reader`.
