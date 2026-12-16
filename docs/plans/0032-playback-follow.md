# Plan 0032 — Follow playback by system

- **Spec:** [0032](../specs/0032-playback-follow.md)
- **Base:** main @ 8dc2588f9fdea1b31f26cf54e88e714b9ecfe9ea
- **Verification:** `npm run check && npm run build && npm run test:manifest && npm run test:validation`

## Approach
Integrate the standalone candidate through a separate PR. Reuse the playhead's current system. Keep motion, manual suspension and cleanup in a per-reader controller. Exercise real rendered systems in a local Chromium fixture.

## Tasks
### T1 — Integrate and validate the scrolling patch
- **Depends on:** none
- **Route:** implement (default), then Claude review
- **Owns:** package.json, packages/pepperscore/src/components/PepperScore.tsx, packages/pepperscore/src/lib/playback-follow.ts, validation/playback-follow.html and validation/playback-follow.mjs
- **Acceptance:** AC1–AC4
- **Verify:** focused regression on base and candidate, full verification via CI. See [dispatch](../handoffs/2026-12-16-0032-playback-follow--lead-to-codex.md).

## Merge order
One PR after independent approval and green checks on its reviewed head.

## Risks
Paint transforms change geometry during resize. Internal paging needs scaled padding. Recheck manual overrides during a held note and ensure no 0031 files enter the diff.
