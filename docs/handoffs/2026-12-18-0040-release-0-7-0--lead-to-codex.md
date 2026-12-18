# 0040 — Prepare stable pepperscore 0.7.0

- **Type** release metadata following [0033](2026-12-17-0033-release-0-6-0--lead-to-codex.md) · Kind impl · Risk low
- **Ledger** 0040 · Branch orch/0040-release-0-7-0 · Isolated T3 checkout · Port 5600
- **Base** 7b38dcee80d08d5e8d7ac3655ab725f8fb01aece plus committed lead docs. Verify the dispatched main revision and ancestry of 887c337. Never start from the experiment stack.

## Goal and scope

Prepare a draft metadata PR for the stable minor release requested for First Songs. The consumer team owns npm publication and integration. No credentials, publication, deployment, release tags, production edits, new dependencies, #108, motion experiment, 0031 or consumer repo changes.

## Files you own

- packages/pepperscore/package.json version, apps/reader/package.json exact pepperscore pin and only their two corresponding package-lock.json entries. Set 0.7.0, leaving all other versions unchanged.
- packages/pepperscore/CHANGELOG.md. Prepend a dated 0.7.0 entry. In packages/pepperscore/README.md remove only the stale word “proposed” from “This proposed API is opt-in.” The contract is approved.
- Acknowledge here and write your own 0040 return handoff. No other files.

## Acceptance criteria

- Compare the package against 0.6.0 release e6f18db. Cover #102 and #103 timed held chords and bass, authored harmony offsets, tempo, repeats and seek recovery. Cover #106 and #107 opt-in MusicXML/MXL roles and staff bindings, practice, independent print and mix, generated backing without doubling, source identities and the host events. Describe only the shipped behaviour, including unchanged defaults. Check the PDF error handling. Exclude future profiles, TAB recovery, repeat-symbol recovery, expression and speed claims.
- A clean tarball contains version 0.7.0, built implementation and public declarations for partRoles, onPartChange, onMixChange, onPlaybackEvents, the PepperScorePartRoles type and playbackFollow. Verify package entry points and required assets, no source or test artifacts. Preserve candidate tarball, version, size, file count, SHA256, SHA1, integrity, build versions and sorted file hashes in persistent local cache outside git. Give lead the exact path and packing command.

## Verify with

Run npm ci, npm run check, npm run build, npm run test:manifest, npm run test:harmony, npm run test:api, npm run test:clock-embed, npm run test:playback-follow and npm run test:pack. Preserve original limits. Run orch-deslop within scope. After build, use npm pack -w pepperscore --ignore-scripts --json --pack-destination with a fresh directory outside the repo. Inspect its actual contents. Recheck four version values and diff scope. Full test:validation runs in CI and on t3box against the clean combined tree. Notify lead with draft PR URL and final SHA as soon as available. No merge, publication, PR watching or delegation.

## Dispatch update (2026-12-18, lead on Claude Opus 5.5)

- **Route**: Codex is at its usage limit until 2026-12-22, so this task goes to Anthropic claude-sonnet-5-5 (AGENTS.md §2 alt). Review will be non-Anthropic. Use the filename as is and name your return handoff `…-0040-release-0-7-0--claude-to-lead.md`.
- **Base**: current main (the commit this handoff was dispatched from). It descends from 887c337. Branch from it, not from 7b38dce.
- **Local load**: 0036 A/A calibration R2 may still be running on this machine. The release has priority, but keep local work light. Run locally only `npm ci`, `npm run check`, `npm run build`, `npm run test:manifest` and the `npm pack` inspection above. Don't run the browser suites (`test:harmony`, `test:api`, `test:clock-embed`, `test:playback-follow`, `test:pack`, `test:validation`) locally. CI runs them on the PR, and t3box runs the full set on the exact combined tree. Record them as "not run locally: CI and t3box" in your return handoff.
- **Merge authority**: the human approved merging this metadata PR, including the reader's exact pin, after independent approval, green CI and t3box's verified combined tree. Publication stays with t3box.

## Release gates and known gotchas

Independent cross-vendor approval, all three green checks on the final head, conditional human authority for the pin, exact combined-tree validation and lead verification of the merged pack before clearance to t3box. The Webpack pin in #107 is test-only. Read GBrain projects/scoreflow-music-reader/release-0033 and projects/scoreflow-music-reader/timed-harmony-0034. Keep heavy local validation out of the reserved 0036 window.

## Receiver ack

Claude Sonnet 5.5 (implementer) acknowledges, 2026-12-18. Branch orch/0040-release-0-7-0 created from 1fbc32a; 887c337 is an ancestor. I will change only the files I own: the pepperscore version (0.7.0), the reader's exact pin and their two package-lock.json entries, the dated 0.7.0 CHANGELOG entry, the one README word "proposed", and my own handoffs. The CHANGELOG entry will describe only behaviour shipped in #102, #103, #106 and #107 (timed held harmony, opt-in MusicXML/MXL part roles, practice, print and mix, generated backing, host events), with defaults unchanged and the PDF error handling checked. Locally I run only npm ci, check, build, test:manifest and the npm pack inspection; the browser suites are "not run locally: CI and t3box". The packed tarball is kept in a persistent cache outside git. No publish, tags, credentials or deployment, no PR watching, no delegation.
