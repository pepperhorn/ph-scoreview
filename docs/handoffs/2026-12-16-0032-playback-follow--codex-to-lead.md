# Handoff: 0032 — Native playback follow (Codex → lead)

- **Date:** 2026-12-16
- **Type:** return
- **Ledger:** 0032 · **Spec:** [0032](../specs/0032-playback-follow.md) · **Plan:** [0032](../plans/0032-playback-follow.md), T1
- **Dispatch and receiver ack:** [lead to Codex](2026-12-16-0032-playback-follow--lead-to-codex.md)
- **Branch:** `orch/0032-playback-follow`
- **Worktree:** `/home/shaun/.t3/worktrees/ph-vexflow-view/t3-f418e0fc-b009d8fe9a757edd`
- **PR:** https://github.com/pepperhorn/ph-scoreview/pull/100 (draft against `main`)
- **Base commit:** fetched `origin/main` at `84b68cd7fe9d2e4b01179db8017241bf76702d58`, with dispatch `55bc07dbcc75bd5e138fb2163023377875696ffd` verified as an ancestor.
- **Implementation commit:** `7b6f202ee6514bea4e63b11093ccc6077b3dc897`
- **Acknowledgement commit:** `06aaf4a`
- **Port:** validation used ephemeral loopback ports; no server remains running.
- **Status:** closed (candidate complete; review and CI pending)

## Goal
Integrate the standalone playback scrolling fix for review, prove the regression on the broken base, and submit a draft PR. Review and green full CI are required before merge.

## Context you need
The supplied `/tmp/pepperscore-scroll.lPo8XX/playback-follow.patch` matched SHA-256 `423ceff23d9129682fc2c509029c68acf4b3e5bbe4d13d5e8f276e5e60ad2b81`. I applied only its two validation files before the base run, then its remaining three files after the expected failure. A reverse apply check passed for the complete candidate before cleanup. The only deviation from the supplied patch is one corrected validation comment; behavior is unchanged.

## Scope
- **In:** native and external playback follow, explicit host scrollports and insets, suspension and motion cleanup, rendered Chromium fixture.
- **Out:** 0031, expression, rest cursor changes, audio changes, consumer changes, release, deployment, package publication and kit upgrade.
- **Files owned and changed:** `package.json`, `packages/pepperscore/src/components/PepperScore.tsx`, `packages/pepperscore/src/lib/playback-follow.ts`, `validation/playback-follow.html`, `validation/playback-follow.mjs`, receiver acknowledgement and this return handoff.
- **Do not touch:** all other files; the original standalone worktree and live host fallback were preserved.

## Acceptance criteria
- [x] AC1 local proof: opening returns from the host end, successive systems move forward without note bounce, the half-rest causes no second turn, final system remains readable, short screens prioritise the current system.
- [x] AC2 local proof: external and native clocks, disabled follow, explicit ancestor scrolling and no competing internal scroll.
- [x] AC3 local proof: stop/pause/seek interruption, resize, score replacement, synthetic wheel/touch suspension and resume during a held note, reduced-motion jump.
- [x] AC4 focused Chromium proof: 1280×820, 390×844, 844×320, 48 bars with multiple line breaks and a half rest; existing clock/Endless behavior passes.
- [ ] AC4 broader reader/manual paging and full validation: CI gate remains pending. Physical touch and live Melody Book integration are separate checks.

## Verify with
From the repository root, after `npm ci`:
```bash
npm run test:playback-follow
npm run check
npm run build
npm run test:manifest
npm run test:clock-embed
```
All five commands passed both before and after orch-deslop. `git diff --check` and a whitelist scope audit passed. Final implementation diff: five T1 files, 409 insertions and 26 deletions. The only other branch changes are the two owned handoffs. No 0031 files entered the diff.

### Broken-base proof
`node validation/playback-follow.mjs` exited 1 with only the two validation files applied to the fetched base:
```text
Error: opening {"index":0,"top":-4566,"bottom":-4346,"next":-4126,"room":736,"scroll":4638} TimeoutError: page.waitForFunction: Timeout 6000ms exceeded.
```
The host stayed at the end while the opening system was above the viewport. Log: `/tmp/0032-base-playback-follow.log`.

### Candidate output
```text
Native and external clocks, host and internal scrolling, manual overrides, cancellation and reduced motion passed
Result (23 files):
- 0 errors
- 0 warnings
- 0 hints
[build] 10 page(s) built
Demo build uses the library dist (worker chunks and Verovio files match) and ships its notices
GM manifest: 128 local packs, 16 icons and playable voices verified.
Sound packs: complete pack.json, generated core (19 FluidR3 sounds) and versions passed
chromium: clock playhead and count-in, onSeek note/measure clicks, clock handle, re-engrave while paused, one subscription, Endless follow, silent self-driven playback, onTimeUpdate and seek passed
```
Final logs: `/tmp/0032-final-playback-follow.log`, `/tmp/0032-final-check.log`, `/tmp/0032-final-build.log`, `/tmp/0032-final-manifest.log`, `/tmp/0032-final-clock-embed.log`. These are local evidence, not production or physical-device proof.

## Known gotchas / decisions already made
GBrain search read `projects/scoreflow-music-reader` and `projects/scoreflow-music-reader/gotchas-abc-import`. Repository docs governed the implementation. GBrain search reported incomplete semantic indexing; no broader absence claims were made. No GBrain writes were made by the implementer.

## Open questions
None for candidate integration. Full CI and independent Claude-family review remain merge gates.

## Return
- **Outcome:** done for candidate integration; not merged.
- **What changed:** added `playbackFollow` (default enabled, false or explicit container/insets supported), one vertical follower per reader, system lookahead geometry, interruptible 480 ms motion, 2.8 s manual suspension and lifecycle cleanup. Horizontal Endless follow remains in the existing path. Added the focused fixture to `test:validation`.
- **Decisions made:** retained the supplied architecture and behavior. Used client geometry and inverse reveal transforms for actual scrollport alignment; retained scaled page padding for internal paging. No new ADR proposed.
- **orch-deslop:** corrected the misleading comment about disabling ownership; it describes re-enabling follow during a held note now. No behavior edits. All candidate checks passed again.
- **Out-of-scope issues found:** `npm ci` passed and reported 14 audit vulnerabilities (7 moderate, 5 high, 2 critical); no dependency changes made.
- **Follow-ups:** lead must obtain independent review and green `npm run test:validation`, reader browser jobs and pack checks in CI on the reviewed head. Keep the Melody Book workaround until live integration is verified. Kit upgrade remains separate.
- **For GBrain (lead to promote):** native follow can use an explicit ancestor with CSS-pixel insets; measure unscaled system geometry through paint transitions. Local synthetic touch and standalone Chromium proof do not certify consumer integration or physical gestures.
