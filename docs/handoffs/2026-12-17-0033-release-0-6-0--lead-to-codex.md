# 0033 — Prepare pepperscore 0.6.0 (lead → Codex)

- **Type:** quick · **Status:** open · **Ledger:** 0033
- **Branch:** orch/0033-release-0-6-0 · **Worktree:** T3
- **Base commit:** b848f40055f4fe87d004b4033944e4742e3940c5

## Goal
Prepare the requested stable npm release of pepperscore including #100. The new playbackFollow option warrants a minor version. The lead handles publication after independent review and green checks.

## Files you own
Follow the 0.5.1 release precedent (8d18381). Only change the version in packages/pepperscore/package.json, matching workspace and reader entries in package-lock.json, the exact pepperscore pin in apps/reader/package.json, packages/pepperscore/CHANGELOG.md and your two 0033 handoffs. No other package changes, no code changes, no 0031, deployment, publishing or credentials.

## Acceptance criteria
- [ ] The stable version and pins are 0.6.0. The tarball contains playbackFollow in the reader implementation and declarations.
- [ ] The 2026-12-17 entry covers #100 including opt-out and host scroll container with insets, and the WebKit overlapping mark outline fix (2f5b70d). Compare 7c2da17..HEAD under packages/pepperscore. Leave historical entries intact.

## Verify with
Run npm ci, npm run check, npm run test:playback-follow and npm run test:pack. Inspect npm pack -w pepperscore output in a temporary directory for version, declarations and JS. Require full CI before merge. GBrain context projects/scoreflow-music-reader/playback-follow-0032.

## Receiver ack
