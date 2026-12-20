# Handoff 0041 — Instrument picks change sound under a profile

- **Date** 2026-12-20
- **Type** return from Codex to lead
- **Outcome** done
- **Branch** `orch/0041-profile-pick-sound`, draft PR against `main`
- **Worktree** `/home/shaun/.t3/worktrees/ph-vexflow-view/t3-39c479f1-4adf0d6b2c079383`
- **Dispatch** `f89ad5db7aa76f508c9a6b7f6fa08af16ba95bc9`
- **Tested code and fixtures** `02cb9bdb969d172903a9289fa8c5999ffb8ec617`

[Dispatch handoff](2026-12-20-0041-profile-pick-sound--lead-to-codex.md) · [What sounds](../specs/0034-timed-harmony.md#profiles-and-teaching-ranges)

## What changed

An explicit pick on the profiled melody staff now uses the ordinary switch rules for timbre and playback pitch. **As written** plays the source staff's sound. The pick lives in the existing profile session. Backing, saved switches and the existing notation projection retain their dispatch behaviour.

The lead clarified that the reference, labels and PDF must still follow the reader's pick exactly as on the dispatch commit. The wording about an unaffected reference in the dispatch handoff meant preserving that behaviour.

## Proof of done

The browser checks below used a running Vite reader in headless Chromium 153.0.8010.12 with Playwright 1.63.0, a 1280 × 820 viewport, reduced motion and local sound packs. Local commands used Node 26.12.0 and npm 11.20.0 on Linux WSL2. The table uses the tested code and fixture SHA above unless it names dispatch.

| Criterion | Result and evidence |
| --- | --- |
| Same pick with and without a profile | **Fail on dispatch, pass on candidate.** Ran the new [pick comparison](../../validation/harmony-reader.mjs#L752) before changing reader code and against an archive of the dispatch SHA with the expanded test. Concert Trumpet under the profile reported Piano and left MIDI 81 and 86 where the ordinary pick produced 69 and 74. Candidate matched the full melody event objects and the mix instrument and soundfont on all four pairs. Concert Trumpet MIDI `77,79,69,74`, concert Trombone `65,67,69,74`, B♭-written Trumpet `75,77,79,72` and B♭-written Trombone `63,65,67,72`. All four had the same starts at `0,2.4,4.8,7.2` seconds within the respective pair. |
| As written with a saved switch | **Pass.** The [persistence fixture](../../validation/harmony-reader.mjs#L843) kept the stored Alto Sax switch while reporting Piano and the source melody MIDI `65,67,69,74` after the click. |
| Profile and level changes without a pick | **Pass.** The persistence fixture compared the saved melody mix and complete schedule after setting Trumpet and clicking Beginner. Removing the profile restored the saved Alto Sax mix and schedule. The native profile-level fixture also compared attacks, starts and stops across a profile change mid-hold. |
| Backing, notation, reference, print and sibling staves | **Pass.** The four pairs compare all generated chord and bass events and harmony occurrences before and after each profiled pick. The [second-staff fixture](../../validation/harmony-reader.mjs#L595) compares the sibling's SVG staff and its playback events while the picked staff and its silent reference switch to bass clef. On dispatch and candidate I also recorded SVG notes, stacks, labels, clefs and key groups and rasterized downloaded PDFs with Poppler 24.02. The no-profile Trumpet pick, beginner Flute profile with Trombone picked and beginner Trumpet profile with As written picked produced identical snapshots across the two builds. Snapshot SHA-256 `49be409045a7175edda42b66ac4ea6a5cba02653b49a95a76eecc99f23875719`. |
| Lifetime and saved parts | **Pass.** The persistence fixture compared the complete saved parts record and also checked its queued write on a synthetic `pagehide` during an active pick. Changing profile, arrangement, edition, revision or source document and reloading cleared the Trombone pick. Reload and profile removal restored the original document’s saved switch. |
| Native and external playback and host callbacks | **Pass.** The [transport comparison](../../validation/harmony-reader.mjs#L797) clicked Trombone during playback in both modes and compared with the unprofiled reader. Native playback stopped with no new attack. The next Play used the Trombone sample at the scheduled MIDI pitch. The external clock stayed at 0.25 s and playing through the change, responded to the next host seek and produced zero native attacks and buffer starts. `onMixChange` reported the picked sound, and `onPlaybackEvents` reported the corresponding pitches and timings under the same track ID. |
| Sound tab | **Pass.** A source Violin sound yielded to Trombone when the instrument was picked. Choosing Violin on the switched staff replaced its sound and kept the fitted schedule. Picking Trumpet cleared that override. Both modes matched their unprofiled comparisons. The persistence fixture also compared the saved parts record after a Sound pick on the session switch. |
| Public surface and no-profile parity | **Pass.** The declaration gate with `none` matched 397 reachable declarations and all 53 root, 23 audio and 28 instruments exports. The separate dispatch/candidate no-profile browser snapshot matched the complete mix and event payloads as well as screen and PDF. |

## Verification

- `npm run check` passed with 0 Astro errors or warnings. `npm run build` passed and the demo used the library dist.
- `npm run test:manifest` verified 128 local packs and the 19-sound core. `npm run test:api` passed the chrome, settings and host hook checks.
- `npm run test:harmony` passed the four pick comparisons, both clocks, saved parts and scope resets, reference and PDF checks.
- `npm run test:instrument-switch` passed the full picker, saved and host switches, octave tool and chunked ties. `npm run test:clock-embed` passed the host clock and silent self-driven playback checks.
- `npm run test:pepperscore` passed 793 tests in 24 files. `node validation/harmony-declarations.mjs BASE_DIST CANDIDATE_DIST none` passed against the dispatch build.
- `git diff --check main...HEAD` and the ownership check passed. The prose pass trimmed setup and retry wording. The return handoff is the sole change since the tested code and fixtures.

The first unit run passed 792 tests and hit the five-second timeout in the reference-spelling matrix while other checks were running. With browser checks stopped, the full rerun passed all 793 tests. Earlier browser fixture iterations expected an immediate cursor repaint from the ordinary external picker and a redraw when only identity changed back. The final checks use the host's next seek and the returned schedule identity. I stopped the first full harmony run to correct that test wait and restarted the suite from the beginning. No timing budgets changed.

## Decisions made

The display still uses the profile's range and spelling rules. For audio, an instrument pick starts from the stored switch settings, applies explicit session edits and uses the ordinary picker’s staff switch rules. The saved switch is also the baseline for generating harmony. A Sound override on an explicitly picked session instrument expires with that switch. A source Sound choice otherwise keeps the ordinary reader's precedence.

## Follow-ups

Independent review and GitHub's full validation run are pending. No ABC import behaviour changed.

GBrain project context consulted in `projects/scoreflow-music-reader/timed-harmony-0034`.
