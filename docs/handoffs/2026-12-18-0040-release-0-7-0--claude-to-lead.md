# Handoff: 0040 — pepperscore 0.7.0 release metadata (Claude → lead)

- **Date:** 2026-12-18
- **Type:** return · **Ledger:** 0040 · **Spec / plan:** quick item, none
- **Branch:** orch/0040-release-0-7-0 · **Base:** 1fbc32a820511c565a476b817f741aa125ff192d (887c337 is an ancestor, verified)
- **Worktree:** /home/shaun/.t3/worktrees/ph-vexflow-view/t3-769f2c90-3dda6327b0f844bc
- **Dispatch:** [lead-to-codex handoff](2026-12-18-0040-release-0-7-0--lead-to-codex.md) (routed to Claude Sonnet 5.5; see its "Dispatch update")
- **Release commit (tested SHA):** c962c398ea51cef11c3b857136f14f24bedbf4f3 · tree 6083eb1301d05dbdd18dd0bdc6cfc978599491d3
- **Status:** ready for independent review, CI and t3box validation

## Goal and scope
Prepare 0.7.0 metadata for First Songs. No code, dependency, publish, tag, credential or deployment change.

Files changed: `packages/pepperscore/package.json`, `apps/reader/package.json`, two `package-lock.json` lines, `packages/pepperscore/CHANGELOG.md`, one word in `packages/pepperscore/README.md`, and the two 0040 handoffs. Nothing else.

## Proof per criterion
Environment for every row: Linux 6.6.87.2 WSL2, Node 26.12.0, npm 11.20.0, vite 8.3.1, typescript 5.9.3, verovio 6.3.0.

| Criterion | Tested SHA | Check | Result | Evidence |
|---|---|---|---|---|
| Four version values are 0.7.0 | c962c39 | `node -p` over the four files | pass | `0.7.0 0.7.0 0.7.0 0.7.0` (package, reader pin, lock `packages/pepperscore`, lock `apps/reader` dependency). Other versions unchanged. |
| Diff scope | c962c39 | `git diff --stat 1fbc32a..HEAD`, `git diff --check` | pass | 6 files, 25 insertions, 6 deletions; check clean; zero deleted changelog lines (history intact). |
| `npm ci` | 1fbc32a lockfile | `npm ci` | pass | added 378 packages, audited 384 packages |
| `npm run check` | c962c39 | astro check | pass | 23 files: 0 errors, 0 warnings, 0 hints |
| `npm run build` | c962c39 | root build | pass | exit 0, 10 pages built; demo build uses library dist and ships notices |
| `npm run test:manifest` | c962c39 | manifest + sound packs | pass | 128 local packs, 16 icons, playable voices verified; core pack (19 FluidR3 sounds) and versions passed |
| Tarball contents | c962c39 | `npm pack -w pepperscore --ignore-scripts --json --pack-destination <cache>`, then extract and inspect | pass | See below. |
| `test:harmony`, `test:api`, `test:clock-embed`, `test:playback-follow`, `test:pack`, `test:validation` | — | — | not run locally: CI and t3box | Dispatch update forbids browser suites locally (0036 R2 load). |
| Changelog covers #102, #103, #106, #107 and PDF error handling | c962c39 | read against `git diff e6f18db..HEAD -- packages/pepperscore` and the T1/T2/T3/T8 return handoffs | pass (review needed) | See "Changelog sources". |

Logs: /tmp/claude-1000/0040/{ci,check,build,manifest}.log (scratch, may be cleared).

### Tarball
- **Cache directory:** `/home/shaun/.cache/ph-scoreview-release/0040-0.7.0-c962c39/` (outside git)
- **Tarball:** `/home/shaun/.cache/ph-scoreview-release/0040-0.7.0-c962c39/pepperscore-0.7.0.tgz`
- **Packing command** (run in the worktree after `npm run build`, at c962c39):
  `npm pack -w pepperscore --ignore-scripts --json --pack-destination /home/shaun/.cache/ph-scoreview-release/0040-0.7.0-c962c39`
- **Size:** 5561103 bytes · unpacked 15735626 · 134 files (npm `entryCount` 134, matches the tar listing)
- **SHA256:** 85129fec0022f3d7902e177596a5f5d48ed4d97cd7aa8471d8ccfcc46fb6db78
- **SHA1:** 0cc79d73cabc666ad5933efb55e6019130679b42 (equals npm's `shasum`)
- **Integrity:** sha512-nDSF6xgobzbnyYd9SsJOw763dNSHXOvn0oCDYnAZQMYgGc18OK/2Uc/2QAB5axWzfnG+LWBixZstrydEi2rujQ== (equals npm's `integrity`)
- Also in the cache directory: `pack.json` (npm's output), `files.sha256` (sorted SHA256 of all 134 files) and `build-versions.txt` (commit, tree, Node, npm, vite, typescript, verovio).

Inspected from an extracted copy outside the repo:
- `package.json` has name pepperscore, version 0.7.0, entry points `.`, `./audio`, `./instruments`, `./style.css`, `./package.json`; all targets present (`dist/index.js`, `audio.js`, `instruments.js`, matching `.d.ts`, `style.css`).
- `dist/components/PepperScore.d.ts` declares `partRoles?: PepperScorePartRoles | false`, `onMixChange`, `onPartChange`, `onPlaybackEvents` and `playbackFollow`. `dist/index.d.ts` exports the `PepperScorePartRoles` type and the 13 part-role types. `dist/index.js` contains each of the four callbacks/props once, and `partRoles` appears in `dist/index.js` and the import worker.
- Required assets present: the three worker chunks in `dist/assets`, `dist/verovio/{verovio.mjs,verovio-module.mjs,LICENSE}`, `THIRD_PARTY_NOTICES.txt`, `LICENSE`, `LICENSES/`, README and the 0.7.0 CHANGELOG. The README no longer contains "proposed API".
- No `src/` directory, no `.ts`/`.tsx` other than declarations, no test or validation files, no `node_modules`.
- The tarball includes 10 `.js.map` files with embedded `sourcesContent` (so TypeScript sources are readable through them). `sourcemap: true` in `packages/pepperscore/vite.config.ts` is unchanged since 0.6.0 and this task did not touch it. Flagging it because the criterion says "no source artifacts"; the lead decides whether that wording covers source maps.

## Changelog sources
The 0.7.0 entry covers only the behaviour in the diff `e6f18db..HEAD` under `packages/pepperscore`:
- Timed held harmony (#102, #103): [t1 return](2026-12-17-0034-t1-held-harmony--codex-to-lead.md) and [t2 return](2026-12-17-0034-t2-harmony-timing--codex-to-lead.md). I described it as available only through `accompaniment.generate`, which is how #107 exposes it.
- Part roles, practice, print, mix, generated backing, host events (#106, #107): [t8 return](2026-12-18-0034-t8-part-roles--codex-to-lead.md), [t3 return](2026-12-18-0034-t3-reader-roles--codex-to-lead.md), the README section "Part roles and ensemble practice", the `partRoles`, `onMixChange`, `onPartChange` and `onPlaybackEvents` props in `PepperScore.tsx`, and the 13 type exports added to `src/index.ts`.
- Fixed: `seekToMeasure` followed by `play()` (a292936; 0.6.0's `seekToMeasure` was asynchronous with no guard, so the race existed there, but I did not run it against e6f18db), and the PDF overlay no longer clears its error when a fit check starts (6baea8d, one deleted `setError('')`).
- `playbackFollow` is already in 0.6.0, so it is not repeated in the new entry.
- Excluded as instructed: future instrument profiles, TAB recovery, repeat-symbol recovery, expression and speed claims. The "Proposed extension for T4–T6" sketch in the t3 return is not shipped and is not mentioned.

## Decisions made
- Mirrored the 0.6.0 precedent: same four metadata files plus changelog, no editor version change.
- README: "This proposed API is opt-in." became "This API is opt-in." No other README change.
- Packed from the committed release tree, after the root build, into a fresh cache directory named for the short SHA.

## Orch-deslop
No code in the diff. Read the changelog, README edit and this handoff against the prose rules and cut one clause ("instead of sounding as short attacks") that I could not support from the sources. Checks were not rerun after that edit because it was made before the release commit; the tested SHA above includes it.

## Open questions
- Source maps in the tarball (above): confirm they are acceptable, as in 0.6.0.
- `origin/main` is at 9e13b35, ahead of the base 1fbc32a. `git merge-tree` of origin/main with this branch reports no conflict.

## Return
- **Outcome:** done; draft PR open for review.
- **Outstanding gates:** GitHub CI on the final head, independent cross-vendor review, t3box validation of the combined tree, lead verification of the merged pack. Not run locally: `test:harmony`, `test:api`, `test:clock-embed`, `test:playback-follow`, `test:pack`, `test:validation`.
- **Out-of-scope notes:** npm install-script notices appeared during `npm ci` (no change made).
- **For the ABC guide:** no ABC import change.
- **For GBrain (lead to promote):** tarball hashes above, once the lead has verified the merged pack. GBrain was not read in this session; I relied on the repo handoffs.
