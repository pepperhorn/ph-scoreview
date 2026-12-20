# Handoff 0041 — Instrument picks change sound under a profile

- **Date** 2026-12-20
- **Type** return from Codex to lead
- **Outcome** partial local verification. The round 2 fixes and focused checks are complete.
- **Branch** `orch/0041-profile-pick-sound`
- **PR** [Draft #111](https://github.com/pepperhorn/ph-scoreview/pull/111)
- **Worktree** `/home/shaun/.t3/worktrees/ph-vexflow-view/t3-39c479f1-4adf0d6b2c079383`
- **Dispatch** `f89ad5db7aa76f508c9a6b7f6fa08af16ba95bc9`
- **Round 1 tested code and fixtures** `02cb9bdb969d172903a9289fa8c5999ffb8ec617`

[Dispatch handoff](2026-12-20-0041-profile-pick-sound--lead-to-codex.md) · [What sounds](../specs/0034-timed-harmony.md#profiles-and-teaching-ranges)

## Round 1 changes

An explicit pick on the profiled melody staff now uses the ordinary switch rules for timbre and playback pitch. **As written** plays the source staff's sound. The pick lives in the existing profile session. Backing, saved switches and the existing notation projection retain their dispatch behaviour.

The lead clarified that the reference, labels and PDF must still follow the reader's pick exactly as on the dispatch commit. The wording about an unaffected reference in the dispatch handoff meant preserving that behaviour.

## Round 1 proof of done

The browser checks below used a running Vite reader in headless Chromium 153.0.8010.12 with Playwright 1.63.0, a 1280 × 820 viewport, reduced motion and local sound packs. Local commands used Node 26.12.0 and npm 11.20.0 on Linux WSL2. The table uses the tested code and fixture SHA above unless it names dispatch.

| Criterion | Result and evidence |
| --- | --- |
| Same pick with and without a profile | **Fail on dispatch, pass on candidate.** Ran the new [pick comparison](../../validation/harmony-reader.mjs#L846) before changing reader code and against an archive of the dispatch SHA with the expanded test. Concert Trumpet under the profile reported Piano and left MIDI 81 and 86 where the ordinary pick produced 69 and 74. Candidate matched the full melody event objects and the mix instrument and soundfont on all four pairs. Concert Trumpet MIDI `77,79,69,74`, concert Trombone `65,67,69,74`, B♭-written Trumpet `75,77,79,72` and B♭-written Trombone `63,65,67,72`. All four had the same starts at `0,2.4,4.8,7.2` seconds within the respective pair. |
| As written with a saved switch | **Pass.** The [persistence fixture](../../validation/harmony-reader.mjs#L937) kept the stored Alto Sax switch while reporting Piano and the source melody MIDI `65,67,69,74` after the click. |
| Profile and level changes without a pick | **Pass.** The persistence fixture compared the saved melody mix and complete schedule after setting Trumpet and clicking Beginner. Removing the profile restored the saved Alto Sax mix and schedule. The native profile-level fixture also compared attacks, starts and stops across a profile change mid-hold. |
| Backing, notation, reference, print and sibling staves | **Pass.** The four pairs compare all generated chord and bass events and harmony occurrences before and after each profiled pick. The [second-staff fixture](../../validation/harmony-reader.mjs#L595) compares the sibling's SVG staff and its playback events while the picked staff and its silent reference switch to bass clef. On dispatch and candidate I also recorded SVG notes, stacks, labels, clefs and key groups and rasterized downloaded PDFs with Poppler 24.02. The no-profile Trumpet pick, beginner Flute profile with Trombone picked and beginner Trumpet profile with As written picked produced identical snapshots across the two builds. Snapshot SHA-256 `49be409045a7175edda42b66ac4ea6a5cba02653b49a95a76eecc99f23875719`. |
| Lifetime and saved parts | **Pass.** The persistence fixture compared the complete saved parts record and also checked its queued write on a synthetic `pagehide` during an active pick. Changing profile, arrangement, edition, revision or source document and reloading cleared the Trombone pick. Reload and profile removal restored the original document’s saved switch. |
| Native and external playback and host callbacks | **Pass.** The [transport comparison](../../validation/harmony-reader.mjs#L891) clicked Trombone during playback in both modes and compared with the unprofiled reader. Native playback stopped with no new attack. The next Play used the Trombone sample at the scheduled MIDI pitch. The external clock stayed at 0.25 s and playing through the change, responded to the next host seek and produced zero native attacks and buffer starts. `onMixChange` reported the picked sound, and `onPlaybackEvents` reported the corresponding pitches and timings under the same track ID. |
| Sound tab | **Pass.** A source Violin sound yielded to Trombone when the instrument was picked. Choosing Violin on the switched staff replaced its sound and kept the fitted schedule. Picking Trumpet cleared that override. Both modes matched their unprofiled comparisons. The persistence fixture also compared the saved parts record after a Sound pick on the session switch. |
| Public surface and no-profile parity | **Pass.** The declaration gate with `none` matched 397 reachable declarations and all 53 root, 23 audio and 28 instruments exports. The separate dispatch/candidate no-profile browser snapshot matched the complete mix and event payloads as well as screen and PDF. |

## Round 1 verification

- `npm run check` passed with 0 Astro errors or warnings. `npm run build` passed and the demo used the library dist.
- `npm run test:manifest` verified 128 local packs and the 19-sound core. `npm run test:api` passed the chrome, settings and host hook checks.
- `npm run test:harmony` passed the four pick comparisons, both clocks, saved parts and scope resets, reference and PDF checks.
- `npm run test:instrument-switch` passed the full picker, saved and host switches, octave tool and chunked ties. `npm run test:clock-embed` passed the host clock and silent self-driven playback checks.
- `npm run test:pepperscore` passed 793 tests in 24 files. `node validation/harmony-declarations.mjs BASE_DIST CANDIDATE_DIST none` passed against the dispatch build.
- `git diff --check main...HEAD` and the ownership check passed. The prose pass trimmed setup and retry wording. The last round 1 commit added this handoff.

The first unit run passed 792 tests and hit the five-second timeout in the reference-spelling matrix while other checks were running. With browser checks stopped, the full rerun passed all 793 tests. Earlier browser fixture iterations expected an immediate cursor repaint from the ordinary external picker and a redraw when only identity changed back. The final checks use the host's next seek and the returned schedule identity. I stopped the first full harmony run to correct that test wait and restarted the suite from the beginning. No timing budgets changed.

## Round 1 decisions

The display still uses the profile's range and spelling rules. For audio, an instrument pick starts from the stored switch settings, applies explicit session edits and uses the ordinary picker’s staff switch rules. The saved switch is also the baseline for generating harmony. A Sound override on an explicitly picked session instrument expires with that switch. A source Sound choice otherwise keeps the ordinary reader's precedence.

## ABC authoring

ABC import behaviour is the same in both rounds.

GBrain project context consulted in `projects/scoreflow-music-reader/timed-harmony-0034`.

## Round 2

[R1 review at `67c5e99`](https://github.com/pepperhorn/ph-scoreview/pull/111#pullrequestreview-6428627638) · [Updated dispatch handoff](https://github.com/pepperhorn/ph-scoreview/blob/main/docs/handoffs/2026-12-20-0041-profile-pick-sound--lead-to-codex.md#added-after-review-round-1-2026-12-20)

The reviewer found that the display cleared its octave map on a pick while audio kept its copy. A later octave move replaced the audio map with the smaller display map. The pick also used the reader's default playback level and skipped its own stale pins on transposition.

Drawing, playback, the octave tool and Reset now read the same switch after a pick. The first pick carries over saved octave moves and applies any session moves. The displayed range level and fit setting apply to playback. A transposition prunes stale pins on the picked staff through the ordinary fit planner and keeps that staff's saved map. The Sound tab changes the voice and keeps the chosen pitches. Screen and PDF use the same score projection.

### Proof of done

I ran [the six review cases](../../validation/harmony-reader.mjs#L752) against an archive of `67c5e99efc753b18b03fe62d0cd9032df1e34d1d` with the regression fixture overlaid, then on `652970341d3290d8852044434b8165f2dd7b76ef`. Both used the running Vite reader in headless Chromium 153.0.8010.12, Playwright 1.63.0, Node 26.12.0 on WSL2 and a 1280 × 820 viewport. Each case checked the melody's written SVG note names, mix instrument, soundfont and complete scheduled events against the ordinary reader. Each profiled case compared the full saved parts record at the end.

| Case | R1 failure under a profile | Round 2 result with and without the profile |
| --- | --- | --- |
| 8va note 1, pick Trumpet, 8va note 3 | Note 1 was drawn at G4 while it sounded an octave up. The second move dropped it from MIDI 77 to 65. | Note 1 remains at written G5 after the pick. Final MIDI `77,67,81,74`, written `G5,A4,B5,E5`. |
| Save 8va, reload with a profile, pick and move again | The saved move vanished from the drawing and the later edit dropped it from playback. | The same written notes and MIDI as the live sequence. The original saved map still contains its single 8va. |
| Pick Trumpet, move notes 1 and 3, pick Flute, move note 2 | The final move returned notes 1 and 3 to their original octaves. Final MIDI `65,79,69,74`. | Final MIDI `77,79,81,74`, written `F5,G5,A5,D5`. |
| Reset with no selection after a pick | Reset was disabled even though note 1 still played MIDI 77. | Reset was enabled and restored `65,67,69,74`, written `G4,A4,B4,E5`. |
| Trombone, pin note 1, transpose −12 then +12 | The stale pin put note 1 at MIDI 89 and written F6 after the second transposition. | Note 1 returned at MIDI 77 and written F5. The final schedule was `77,79,81,86`. |
| Beginner Trumpet, then choose Advanced and As written | Beginner drew `G4,A4,B4,E5` but sounded `77,79,69,74`. | Beginner sounds `65,67,69,74` at the drawn octaves. Advanced sounds `77,79,81,86`. As written plays Piano at those source pitches. |

The ordinary arm of the four-pair playback matrix now uses Beginner to match the profile. Concert Trumpet changed from `77,79,69,74` in round 1 to `65,67,69,74`. B♭-written Trumpet changed from `75,77,79,72` to `63,65,67,72`. Concert and B♭-written Trombone kept their round 1 values. The ordinary and profiled schedules matched in all four pairs.

### Verification

- `npm run check`, `npm run build`, `npm run test:manifest`, `npm run test:api`, `npm run test:instrument-switch` and `npm run test:clock-embed` passed. The declaration gate with `none` matched all 397 reachable declarations against the dispatch build.
- All six round 2 cases passed. The isolated reader suite also passed the four-pair matrix, both clocks and Sound precedence, the profile lifetime and unload checks, the sibling staff check and the profile level check.
- The first `npm run test:pepperscore` passed 791 of 793 at load 44.3. The ABC mid-bar key and reference-spelling matrix hit their five-second timeouts. Isolated reruns passed 80 of 80 ABC tests and 11 of 11 reference-spelling tests. The full retry and the single-worker retry each passed 792 of 793, with only the reference-spelling timeout. A second isolated reference-spelling run passed 10 of 11 and hit the same timeout at load 41.4.
- The first full `npm run test:harmony` started at load 47.8 and reported missing audio capture in `toggleDuringHold` at line 94. The full rerun started at load 28.9 and hit the 30-second wait at line 85 in the same no-profile check. The unchanged `together` case passed in isolation after each full attempt. Both isolated runs measured the late hold at −40.30 dBFS and release at −140 dBFS.
- The first dispatch parity probe timed out waiting for a PDF download. The isolated retry matched all three dispatch snapshots, including the no-profile mix and schedule, screen notation and PDF rasters. SHA-256 `49be409045a7175edda42b66ac4ea6a5cba02653b49a95a76eecc99f23875719`.
- The prose pass condensed the review findings and repaired the historical fixture links. Ownership, relative link and `git diff --check` checks passed. No timing thresholds changed.

GitHub full validation and independent review are pending for the new head.
