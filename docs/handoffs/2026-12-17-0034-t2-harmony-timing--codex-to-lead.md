# Handoff 0034-t2 — Harmony timing, piano voicing and transport (Codex → lead)

- **Date** 2026-12-17 · **Type** return · **Ledger** 0034 · **Status** ready for review
- [Dispatch](2026-12-17-0034-t2-harmony-timing--lead-to-codex.md) · [Spec AC2, AC5 and AC8](../specs/0034-timed-harmony.md) · [Plan T2](../plans/0034-timed-harmony.md) · [Intake](2026-12-17-0034-first-songs--firstsongs-to-lead.md)
- **Branch** `orch/0034-t2-harmony-timing` · **Base** `5909e12d52751637c1a89d32f1277b4f59b64d0e` · **Ack** `c4e9373`
- **Worktree** `/home/shaun/.t3/worktrees/ph-vexflow-view/t3-47829646-33ae6ce2be0e24b8` · Port 5542 reserved. Browser verification used the repository's isolated loopback Vite harness.
- **PR** [#103](https://github.com/pepperhorn/ph-scoreview/pull/103) · **Initial tested code** `c05684bebf4da03ca53dda283df3961e8d3e53d8` · **Tree** `64929be7a6c596be0477976c7b1f727888e1e50b`

## Goal and outcome

T2 is ready for independent review. The reader carries authored harmony through signed offsets, actual bar lengths and distinct repeat visits. The private piano and acoustic bass tracks release and recover independently while the reference stays aligned with the melody.

## Acceptance and evidence

- **AC2 · Score time.** Worker and direct reads produced the same changes. F/C moved backward into the one-beat pickup at beat 1/2. The forward C/G from that pickup landed in bar index 2 at beat 1/2. A second negative offset crossed two boundaries into the pickup at beat 3/4. Fm6 landed at 1/3 after a backup, forward and divisions change. Bdim landed at 5/2 inside a rest. The test covered an empty bar, a repeated C/G, a tied melody with two performed visits, explicit N.C. and both volta endings. The tempo change from 120 to 60 gave first-pass events at 0.25, 2/3, 4, 5.5 and 6 seconds. The second pass returned at 15.5 s. At 240 BPM, seeking to 1.125 s left 0.875 s in the current hold. A middle repeat used an exact 2/3 boundary and restarted an identical C once.
- **AC2 · Native and host transport.** Seeking to 15.2 s restored five G7 pitches for 0.3 s. Their native buffer releases coincided with the repeat boundary. A backward native seek across tempo and repeat boundaries released the old Fm6 voices and restored each Fm6 pitch and bass for 1.1 s. A further Stop reached −140 dBFS. On a host clock, seeking backward from the second pass to 0.7 s moved the cursor to the triplet note, created zero native attacks or buffer starts and fetched zero FluidR3 packs. The handle forwarded a request to seek to 5 s to the host.
- **AC2 · Load cancellation and isolation.** The delayed bass response completed after Stop, Pause, reload, key change and switching to external clock. Each case had zero attacks, zero native buffer starts and a −140 dBFS meter floor. A replacement seek during the same hold started only the new run. A deliberately late scheduler wake-up skipped expired F/G and Bdim and measured −140 dBFS. A 404 from the bass pack left isolated melody and piano audible at −52.05 and −43.58 dBFS in the integrated repeat. A 404 from the piano pack shared by melody and Chords reported Chords and left the melody audible through TimGM6mb, with melody at −43.90 dBFS and the separately isolated bass at −42.59 dBFS. The warnings identify the affected backing role.
- **AC5 · Piano.** T1 still plays C4 E4 G4 over C2 and G3 B3 D4 F4 over G2. F/C voiced C4 F4 A4 over C2. Fm6 voiced F4 A♭4 C5 D5 over F2. C/G voiced G3 C4 E4 over G2. F/G voiced F4 A4 C5 while G2 continued, with no extra G in the piano. Bdim voiced B3 D4 F4. Altered B♭ retained a spelled F♭. The tests cover both suspensions, an added minor seventh and a written C triad that sounds B♭ while the reference displays C for a B♭ part. The unsupported Fcluster ends the previous span and emits a diagnostic.
- **AC8 · Fixtures and reference.** The synthetic Three Blind Mice triplet and 6/8 pulses shared attack times at 1/6 and 1/3 s and release at 1/2 s. The [tracked MusicXML fixture](../../validation/harmony-timing.musicxml) combines synthetic excerpts of the Happy Birthday pickup and slash, Saints changes and the Danny Boy mid-bar diminished change. Verovio placed the Fm6 reference directly below the melody triplet at the same x-coordinate (delta 0 CSS px at 1280 × 820). The T1 stack toggled during the eight-second sustain with the cursor within 3 px of the melody, one play edge and no extra attack. C opened four backing sources and G7 opened five. The largest loop-seam step was 0.880 of the nearby peak. At 7–7.8 seconds, isolated piano measured −44.24 dBFS and bass −42.27 dBFS. Both reached −140 dBFS 150 ms after release. The disabled proof retained one ordinary piano attack and its sample decay.

## Verification

Linux 6.6.87.2 WSL2, Node 26.12.0, npm 11.20.0, Chromium 153.0.8010.12, 44.1 kHz post-compressor recording. Installed dependencies with `npm ci` and Chromium with `npx playwright-core install chromium`. Built dispatch base before the edits and held its declaration snapshot outside the checkout.

```bash
npm run check && npm run build && npm run test:manifest && npm run test:validation
npm run test:harmony && npm run test:api && npm run test:clock && npm run test:audio && npm run test:transpose
git diff --check origin/main...HEAD
git diff --stat origin/main...HEAD
```

Both groups passed before cleanup on `b451d920a455998ee6df5185993742088c710a67` and after cleanup on the tested tree above. The tree was staged during the repeat and verified against the committed code tree. Both Chromium runs used default timing thresholds.

```text
GM manifest: 128 local packs, 16 icons and playable voices verified.
MusicXML worker matches direct import. Harmony before done: [ [ 4, 'done' ], [ 4, 'done' ], [ 8000, 4, 'done' ] ]
Streaming MusicXML reader matches the DOM importer
Tests  716 passed (716)
Tests  295 passed (295)
chromium: playback highlight in the next, undrawn system 45 ms after its bar began
Native and external clocks, host and internal scrolling, manual overrides, cancellation and reduced motion passed
PDF page model spike passed (chromium): A4 4 lines; A3 4; 2 pages for 80 bars.
Verification exit codes: integrated=0 focused=0 declarations=0
```

**Broken control.** The bass route held its response until after Stop. Temporarily bypassing the playback generation check made `npm run test:harmony` exit 1 at `Stale attack after stop`, observing six attacks where the assertion expects zero. The restored candidate measured zero attacks, zero buffer starts and −140 dBFS. Both broken runs failed on the intended assertion with six stale attacks, on the initial candidate and again on the final staged tree. The fault was temporary.

**Declarations.** The reader, audio and instruments entries, reader props and AudioPlayer declarations match the dispatch base byte for byte. Strict TypeScript equality passed for 90 exports across the three entries. Of 43 recursively reached declarations, 38 match byte for byte. The five internal deltas are the notation document and MusicXML reader, harmony source, roadmap and fraction helpers.

**Orch-deslop.** Reused gain allocation, removed repeated MusicXML reads, and kept late backing attacks within their performed spans. The browser check deliberately delayed the scheduler and measured the expired window.

## Scope and decisions

- Code is confined to the reader, private harmony, parser and notation, playback roadmap and FluidR3 files in the dispatch, plus the tracked harmony host and fixtures. The public entries, saved schema, dependencies, CI, consumer code, 0031 and the ledger were excluded.
- Normalize against the same measure lengths the roadmap uses. Keep authored event IDs and exact fractions through visit selection, and interpolate in the existing tempo map for audio scheduling. On a backward repeat entry restore the written state. A forward ending skip keeps the last performed state until a written change is encountered in the selected ending.
- Coalesce piano and bass holds independently. An unavailable optional voice is removed from the current mix. When authored melody and held Chords share a failed FluidR3 pack, the authored track uses the existing GM fallback. Only the active transport generation may install new players or start sources.
- The stated registers are private-fixture decisions. The [MusicXML degree-alter rules](https://www.w3.org/2021/06/musicxml40/musicxml-reference/elements/degree-alter/) set added degrees relative to the dominant chord. Unsupported shapes and instructional ranges remain with later tasks.
- **For the ABC guide** The parser changes apply to MusicXML.

## Follow-ups

The proof covers synthetic scores and local Chromium with bundled sound packs. Physical listening and reference printing are outside this proof. S48 and 0035 remain separate. Both strict large-score runs passed, with highlight delays of 135 ms and 45 ms.

GBrain consulted — `projects/scoreflow-music-reader` and `projects/scoreflow-music-reader/timed-harmony-0034`. The lead can promote the signed-offset, repeat entry and shared-pack fallback evidence after review.

## Review round 1

Both findings in the [independent review](https://github.com/pepperhorn/ph-scoreview/pull/103#pullrequestreview-6390352792) at `ed2fcb2d16afe1f84c5c8b65fb7f33438e694823` are addressed. The corrected code is `6765cac730b126bb8060e36c8ed59db6047d3528` (tree `b555b095099b11f4b832731d962d4d339fdaa9c1`).

### Proof of done

- **Public transport.** A six-bar MusicXML reader at 60 BPM with no harmony provider exercises the real handle and records buffer sources. On the reviewed head, `seekToMeasure(3); play()` started one C4 at bar 1 and highlighted the first note. Both immediate call orders now start one F4 at bar 4 near 12.3 s and highlight the fourth note. A direct seek before play does the same. A direct seek while starting supersedes a pending measure seek through the explicit-start path. Stop discards the pending seek and run before any source starts. The next fresh play starts one C4 at bar 1. With a host clock, a measure seek requests 12 s from the host and starts zero native sources.
- **Forward navigation.** With the reviewed backing implementation, the unaltered C triad was cut and struck again at 12 s on the second ending and at 20 s at the coda. The corrected ending holds piano and bass from 8 to 16 s, and the corrected coda holds both from 12 to 24 s. Each fixture covers an implicit hold, an explicit repeated C, F/C with only the chords changing, and C/D with only the bass changing. Seeking 0.5 s after the skip restores each active pitch once until N.C. The existing same-chord middle repeat still releases and restarts at its backward boundary.
- **Negative controls.** The new Chromium assertions failed for the wrong note and cursor on the reviewed head and for the split forward spans with the reviewed backing. Both passed with the corrections. On the final tree, bypassing the playback generation check for private harmony failed at `Stale attack after stop` with six attacks against zero. Restoring the guard and rerunning `npm run test:harmony` gave zero attacks, zero buffer starts and −140 dBFS.

### Decisions and repeat verification

A fresh Play preserves requests to resolve a measure. An idle direct seek skips its asynchronous UI update once a play run has taken ownership. Stop and explicit restarts still invalidate obsolete seeks. Only a backward roadmap entry forces a backing restart. A forward entry carries the last performed pitches and changes each role only when its resolved pitches change.

On `a292936f41ceb69de35386b6e746397b25e589c7`, the focused suites and declaration comparison passed. The first integrated run stopped at a 225 ms import task against the 200 ms budget. The same strict large-score fixture then passed on the reviewed head and candidate on this host. Their longest import tasks were 60 ms and 83 ms, with highlight delays of 453 ms and 338 ms. The remaining validation scripts passed separately through PDF.

Two post-cleanup attempts reported a T1 pickup at 0.777 s against 0.800 s ± 0.020 s and an incomplete 256-frame meter capture in the existing missing-bass test. The focused suite and the reviewed head’s harmony suite passed when rerun separately. The final sequence preserves the original audio checks' order and runs the new cases afterward. The final integrated and focused groups both exited 0 with the original thresholds.

```text
GM manifest: 128 local packs, 16 icons and playable voices verified.
Plain reader: host clock measure seek { requests: [ 12 ], attacks: 0, starts: 0, plays: 0 }
Tests  716 passed (716)
Tests  295 passed (295)
chromium: import shown after 739 ms; main-thread long tasks during import: []
chromium: playback highlight in the next, undrawn system 40 ms after its bar began
PDF page model spike passed (chromium): A4 4 lines; A3 4; 2 pages for 80 bars.
90 exported types and values pass strict TypeScript equality.
Verification exit codes: integrated=0 focused=0 declarations=0
```

The [verification commands](#verification) above ran on Linux WSL2 with Node 26.12.0, npm 11.20.0, and Chromium 153.0.8010.12. The public entry and reader handle declarations also matched the reviewed head byte for byte. The declarations snapshot and timing comparisons used isolated directories.

**Orch-deslop:** Reused the beat comparison at slice entry, named the regression file for transport, and checked the remaining chord and bass spans separately after seek. Kept the original audio checks ahead of the new navigation cases.

The scope audit against `origin/main` covers the original T2 ownership. S48 and 0035 keep their separate ledger entries. The local proof uses synthetic fixtures in Chromium. GitHub checks and independent review apply to the new PR head.
