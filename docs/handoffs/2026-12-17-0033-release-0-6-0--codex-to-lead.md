# Handoff: 0033 — pepperscore 0.6.0 release metadata (Codex → lead)

- **Date:** 2026-12-17
- **Type:** return · **Ledger:** 0033 · **Spec / plan:** quick item, none
- **Branch:** orch/0033-release-0-6-0
- **Worktree:** /home/shaun/.t3/worktrees/ph-vexflow-view/t3-6b110684-a6d17c9a4e62ce41
- **PR:** https://github.com/pepperhorn/ph-scoreview/pull/101 (draft, against main)
- **Base commit:** 851ea3705e87a9deba8690048dfadaa157012914 (fetched origin/main)
- **Required ancestor:** 0731b89b480c43ac0d4495693874646705ccb2c5, verified with git merge-base --is-ancestor
- **Release commit:** 9ff6f2b4c7f9be4c65cfa6e0dcf6c41e90279087
- **Status:** closed; ready for independent review and full CI

## Goal
Prepare pepperscore 0.6.0 for independent review and full CI before the lead handles publication. The [dispatch handoff](2026-12-17-0033-release-0-6-0--lead-to-codex.md) defines the scope and acceptance criteria.

## Scope
- **In:** release version, exact reader pin, matching lockfile entries, dated changelog and task handoffs.
- **Out:** code, dependencies beyond the pepperscore version pin, editor version changes, 0031, publication, deployment, credentials, merge, PR watches and delegation.
- **Files owned:** packages/pepperscore/package.json, apps/reader/package.json, package-lock.json, packages/pepperscore/CHANGELOG.md and the two 0033 handoffs.
- **Do not touch:** all other files, including the ledger and ABC guide.

## Acceptance criteria
- [x] pepperscore version and reader pin are 0.6.0; both lockfile entries match.
- [x] The packed artifact contains playbackFollow in the reader declarations and implementation, including boolean opt-out and container/inset options.
- [x] The 2026-12-17 changelog entry covers #100 and WebKit overlapping mark outlines (2f5b70d); historical entries remain byte-for-byte unchanged.
- [x] Compared 7c2da17..HEAD under packages/pepperscore: playback follow (7b6f202) and mark outlines (2f5b70d) are the only package changes since that release baseline.

## Verify with
```bash
npm ci
npm run check
npm run test:playback-follow
npm run test:pack
npm run build
npm run test:manifest
git diff --check
```

All four dispatch checks passed twice, including the orch-deslop repeat. Root build and manifest validation also passed. Each command above exited 0. Full `test:validation` and the Firefox/WebKit suites remain part of the required CI gate; they were not run locally for this metadata task.

```text
npm ci: added 378 packages, and audited 384 packages in 23s
npm run check: Result (23 files): 0 errors, 0 warnings, 0 hints
npm run test:playback-follow:
Native and external clocks, host and internal scrolling, manual overrides, cancellation and reduced motion passed
npm run test:pack:
Pack smoke: pepperscore-0.6.0.tgz (125 files) has the build output and no sources
Pack smoke: a fresh Vite + React host build passed
Pack smoke: Vite: a failed lazy PDF chunk recovers through the cache-busted retry
Pack smoke: a fresh Webpack + React host build passed
Pack smoke: Webpack: a failed lazy PDF chunk degrades to the ordinary error and Reload button
Pack smoke: a fresh Astro + React host build (client:only island) passed
Pack smoke: importing pepperscore in Node touches no window, document, storage or location
Pack smoke: a fresh Astro SSR host (output: server, @astrojs/node, client:visible island) built, served and answered 200
Editor pack: 85 allowed files; CSS 41023 bytes without embedded fonts; clean pack JSON; fresh consumer ESM import, declarations, CSS and Vite build passed; production dev licence rejected.
npm run build:
Demo build uses the library dist (worker chunks and Verovio files match) and ships its notices
npm run test:manifest:
GM manifest: 128 local packs, 16 icons and playable voices verified.
Sound packs: complete pack.json, generated core (19 FluidR3 sounds) and versions passed
git diff --check: no output, exit 0
```

Local logs: /tmp/0033-ci-r2.log, /tmp/0033-check-r2.log, /tmp/0033-follow-r2.log, /tmp/0033-pack-r2.log, /tmp/0033-build.log, /tmp/0033-manifest-r2.log and /tmp/0033-tarball-inspection.log.

### Packed artifact
Packed with `npm pack -w pepperscore --ignore-scripts --pack-destination <temporary directory>` after the pack suite built the package. Inspected tar members directly, without extracting into the checkout.

```text
Tarball: /tmp/0033-release-pack-9byombcu/pepperscore-0.6.0.tgz
SHA256: 4b86e12f0dcbcb1a6d8547831aea5088dda369462c19f323264f2059dcde5f3a
Version 0.6.0, playbackFollow prop and boolean/container/inset declarations, runtime JS and changelog verified.
Pack entries: 125
```

Checked package.json, dist/components/PepperScore.d.ts, dist/lib/playback-follow.d.ts, dist/index.js and CHANGELOG.md. The package smoke suite also installs this release into fresh Vite, Webpack, Astro static and Astro SSR hosts, and checks the editor consumer.

## Known gotchas / decisions already made
GBrain page used: `projects/scoreflow-music-reader/playback-follow-0032`. Verified its release-relevant claims against the current package diff. Consumer integration remains a separate check. The existing S41 paused-seek issue and S42/S43 documentation/keyboard suggestions are outside this metadata task.

The dispatch message explicitly replaced the handoff's older b848f40 base with origin/main. Ack committed first as c6fe9eb. Release version 0.6.0 follows the lead's minor-release decision for the new playbackFollow prop; no new API decision was made here.

## Open questions
None for implementation. Full CI and independent review remain required before merge; publication belongs to the lead.

## Return
- **Outcome:** done; ready for review
- **What changed:** four 0.6.0 metadata values and a new changelog section; task acknowledgement and return proof.
- **Decisions made:** retained the 0.5.1 release precedent (8d18381), changing only the same four release files plus handoffs. No ADR needed.
- **Orch-deslop:** reviewed the committed acknowledgement, complete release diff and return prose. No generated code or prose cleanup was needed. All dispatch checks passed again.
- **Scope audit:** release commit changes exactly four owned metadata files (14 insertions, 4 deletions). The full branch adds only the two owned 0033 handoffs. No 0031 or code changes.
- **Out-of-scope issues found:** npm reports 14 audit advisories (7 moderate, 4 high, 3 critical) and install-script notices; build chunk-size warnings remain. No dependency or script-approval changes made.
- **Follow-ups:** independent review and full CI on the final PR head, then lead publication. Local smoke tests do not prove live consumer integration, deployment or physical-device behavior.
- **For the ABC guide:** no ABC import behavior changed.
- **For GBrain (lead to promote):** this task prepares release metadata only; publication must be recorded separately once performed.
