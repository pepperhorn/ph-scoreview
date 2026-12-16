# Handoff 0032 — Native playback follow (lead → Codex)

- **Date:** 2026-12-16 · **Type:** dispatch · **Status:** open
- **Ledger:** 0032 · [Spec](../specs/0032-playback-follow.md) · [Plan](../plans/0032-playback-follow.md) T1
- **Branch:** orch/0032-playback-follow · **Worktree:** created by T3 · **PR:** draft against main
- **Base commit:** 8dc2588f9fdea1b31f26cf54e88e714b9ecfe9ea · **Port:** 5520 if needed

## Goal
Prepare the existing standalone scrolling fix from Melody Book request b8904b2 for review. The user requested merge after review and checks.

## Context you need
The previously tested patch is supplied locally by the lead. Verify SHA-256 423ceff23d9129682fc2c509029c68acf4b3e5bbe4d13d5e8f276e5e60ad2b81 before applying. Preserve the original worktree.

## Scope
- **Files you own:** the five files in plan T1, this acknowledgement and your return handoff.
- **Out:** 0031, audio, expression, consumer changes, deployment, release and package publication.

## Acceptance criteria
- [ ] AC1–AC4 in the spec. No unrelated changes.

## Verify with
Install with npm ci. First apply only the two validation files to the broken base. Run node validation/playback-follow.mjs and confirm that the host remains at the end when playback starts. Then apply the remaining three files and run npm run test:playback-follow. Require both results and a clean scope audit. Run npm run check, npm run build, npm run test:manifest and npm run test:clock-embed. The full validation suite, including reader and pack checks, must pass in CI before merge.

## Known gotchas / decisions already made
GBrain project projects/scoreflow-music-reader. Local Chromium is independent of Melody Book. Leave the live host fallback in place. Use the actual scrollport and handle redraw transforms.

## Open questions
None.

## Receiver ack
