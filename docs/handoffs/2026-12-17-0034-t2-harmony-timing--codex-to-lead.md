# Handoff 0034-t2 — Harmony timing, piano voicing and transport (Codex → lead)

- **Date** 2026-12-17 · **Type** return · **Ledger** 0034 · **Status** ready for review
- [Dispatch](2026-12-17-0034-t2-harmony-timing--lead-to-codex.md) · [Spec AC2, AC5 and AC8](../specs/0034-timed-harmony.md) · [Plan T2](../plans/0034-timed-harmony.md) · [Intake](2026-12-17-0034-first-songs--firstsongs-to-lead.md)
- **Branch** `orch/0034-t2-harmony-timing` · **Base** `5909e12d52751637c1a89d32f1277b4f59b64d0e` · **Ack** `c4e9373`
- **Worktree** `/home/shaun/.t3/worktrees/ph-vexflow-view/t3-47829646-33ae6ce2be0e24b8` · Port 5542 reserved. Browser verification used the repository's isolated loopback Vite harness.
- **PR** [#103](https://github.com/pepperhorn/ph-scoreview/pull/103) · **Tested code** `c05684bebf4da03ca53dda283df3961e8d3e53d8` · **Tree** `64929be7a6c596be0477976c7b1f727888e1e50b`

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
