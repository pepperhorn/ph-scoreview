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

## Release gates and known gotchas

Independent cross-vendor approval, all three green checks on the final head, conditional human authority for the pin, exact combined-tree validation and lead verification of the merged pack before clearance to t3box. The Webpack pin in #107 is test-only. Read GBrain projects/scoreflow-music-reader/release-0033 and projects/scoreflow-music-reader/timed-harmony-0034. Keep heavy local validation out of the reserved 0036 window.

## Receiver ack

Pending dispatch after local calibration releases the machine.
