# Handoff 0034-t1 — Held backing and silent reference (Codex → lead)

- **Date** 2026-12-17 · **Type** return · **Ledger** 0034 · **Status** open for review
- [Dispatch](2026-12-17-0034-t1-held-harmony--lead-to-codex.md) · [Spec AC1](../specs/0034-timed-harmony.md) · [Plan T1](../plans/0034-timed-harmony.md) · [Intake](2026-12-17-0034-first-songs--firstsongs-to-lead.md)
- **Branch** `orch/0034-t1-held-harmony` · **Base** `027e4843229cb764e07bcd855d92ddcc92416c4e` · **Ack** `c9874bc`
- **Worktree** `/home/shaun/.t3/worktrees/ph-vexflow-view/t3-5f89475c-8645cae437fbfe80` · **Port** 5541 reserved. Automated checks used the repository's ephemeral loopback Vite harness.
- **Draft PR** [Task branch](https://github.com/pepperhorn/ph-scoreview/pulls?q=is%3Apr+head%3Aorch%2F0034-t1-held-harmony) · **Tested code** `a28c83a830e6b0fb0c792f00204df5348b7d1e6b` · **Tree** `36955fa67aa26462d3307dd9d7f96d2b0d7ef296`

## Goal and outcome

Done for AC1. The minimal source reader plays held piano and acoustic bass through the shared Web Audio graph. The host can show a silent staff during playback. Only the tracked validation host enables the private React context.

## Scope and context

Changes cover the two T1 handoffs, root harmony test script and validation wiring, `validation/harmony*` and the following paths under `packages/pepperscore/src`.

- `components/PepperScore.tsx`, `lib/harmony/{source,backing}.ts`
- `lib/{import,import-protocol,import.worker,render,verovio.worker,fluid-player}.ts`
- `lib/notation/{musicxml-source,document,mei-view}.ts`

The public entry points, Score, frozen parser oracle, saved data, dependencies, CI workflows and consumers are unchanged. No release, deployment or merge. The separate 0031 draft overlaps the reader, parser and root scripts and remains parked.

GBrain consulted for context — `projects/scoreflow-music-reader`, `projects/scoreflow-music-reader/timed-harmony-0034`, `projects/scoreflow-music-reader/playback-follow-0032`.

## Acceptance criteria and evidence

- [x] **Worker and direct read** both yielded C at bar index 1 beat 0, C at 3 beat 0, G7 at 3 beat 2 and N.C. at 4 beat 0. Four distinct identities, including the authored G7 ID. Beat counts were 1, 4, 4, 4, 4. A dense import sent 8,000 then 4 changes before completion. The original event list survived the deferred timeline and a score copy. The only timeline event belonged to P1-1. The frozen parser comparison passed.
- [x] **Timing and attacks** — [Synthetic MusicXML](../../validation/harmony.musicxml) at 75 BPM gave a 0.8 s silent pickup, then simultaneous C4 E4 G4 and C2 for 8 s across an empty bar and a repeated C. G7 entered two beats into the rest at 8.8 s. G3 B3 D4 F4 and G2 sounded for 1.6 s until explicit silence at 10.4 s. These are fixture registers. One attack per pitch per role, four then five, plus the single muted melody D5. All player times matched native buffer source starts.
- [x] **Reference and cursor** — At 1280 × 820, the [host](../../validation/harmony.html) showed, hid and showed the reference at 1.37, 1.44 and 1.67 s. Both stacks sat below the melody and inside the system. Rounded x, y, width, height in CSS pixels were (482, 413, 18, 91) and (946, 420, 18, 106). The playhead stayed within 3 px of P1-1-1-0. One play, zero stops or extra attacks. Only P1-1 appeared in onReady. Muting both roles during C left two visible stacks and reached the meter floor. Unmuting restored the hold.
- [x] **Audio and compatibility** — The [test](../../validation/harmony.mjs) sampled the first channel of the master compressor output at 44.1 kHz using the tracked complete FluidR3 packs. With melody muted, each backing track used gain 0.46188 when enabled and zero when isolated out. A separate reader without a provider played one unlooped eight-second authored D5 at 30 BPM. It decayed to the floor.

RMS in dBFS, relative to C onset. Early spans 0.1–0.7 s, late 7–7.8 s, G7 8.1–9.4 s and release 150–550 ms after the G7 end. The reporting floor is −140 dBFS. Missing samples do not count as silence.

| Mix | Pickup | Early | Late | G7 | Release |
| --- | ---: | ---: | ---: | ---: | ---: |
| Piano | −140 | −41.15 | −44.24 | −41.43 | −140 |
| Bass | −140 | −40.00 | −42.27 | −42.07 | −140 |
| Together | −140 | −37.68 | −40.30 | −39.51 | −140 |

Late levels exceeded −60 dBFS with drops of 3.09 and 2.27 dB. Release passed the −80 dBFS limit. At the four C loop joins the largest sample step was 0.880 times the largest adjacent step across 256 samples per side, checked on both channels. This measures waveform continuity. Physical speakers, listening quality and other browser engines remain unverified.

## Verify with

Linux WSL2 6.6.87.2, Node 26.12.0, npm 11.20.0, Chromium 153.0.8010.12. Ran `npm ci`, `npx playwright-core install chromium` and an unchanged root build before code edits. Retained declarations outside the worktree. Both command groups passed at `464272cd619cfcf6ed94d765bafb21cf4f63f4db` and on the cleanup tree above.

```bash
npm run check && npm run build && npm run test:manifest && npm run test:validation
npm run test:harmony && npm run test:parser-diff && npm run test:api && npm run test:audio && npm run test:clock-embed && npm run test:playback-follow
git diff --check main...HEAD
git diff --stat main...HEAD
```

**Negative control** — Temporarily disconnected only generated backing from its gain node in `fluid-player.ts`. Player and source calls still ran. On both candidates `npm run test:harmony` exited 1 with `piano attack: missing audio (-140 dBFS)`. Restored the file and checked its diff before the passing runs. No fault injection remains.

**Declarations** — Compared 18 files byte for byte, including the three public entries, PepperScore props and handle, Score, and all seven files in the audio entry's import graph. Strict TypeScript equality checks on the built packages found zero differences across the 26 reader and 13 audio types and exported values, including AudioPlayer.start. Only internal declarations changed in the import protocol, FluidPlayer, MusicXML read result, document helper, MEI view and render options.

**Verification excerpts**

```text
GM manifest: 128 local packs, 16 icons and playable voices verified.
MusicXML worker matches direct import. Harmony before done: [ [ 4, 'done' ], [ 4, 'done' ], [ 8000, 4, 'done' ] ]
Streaming MusicXML reader matches the DOM importer
Tests  716 passed (716)
Tests  295 passed (295)
Native and external clocks, host and internal scrolling, manual overrides, cancellation and reduced motion passed
PDF page model spike passed (chromium): A4 4 lines; A3 4; 2 pages for 80 bars.
```

## Decisions made and follow-ups

- Key harmony by source document. Use the timeline's measure and tempo boundaries for backing. Keep the generated tracks out of staff discovery, inference, PDF and cursor selection. Add the treble layer to the MEI view only. T6 owns reference printing.
- Use a separate FluidR3 player key for held backing so melody and backing can share a pack with different envelopes. Long notes loop from 440 ms over roughly 280 ms of full cycles with a 120 ms cosine crossfade. Backing releases over 40 ms. For GBrain, the complete piano and bass samples end around 3.14 s, so scheduled duration alone cannot prove a hold.
- `orch-deslop` replaced object identity checks with a private track flag and removed an unused projection field. The test now waits for the cursor and checks the pickup against the audio clock. Both verification groups passed again.
- T1 targets the synthetic concert-treble case with natural-root major and dominant chords. Other qualities, slash voicings, exact repeat and seek semantics, transposition and failure isolation remain for later tasks. Generated tracks use bundled FluidR3 samples only. A missing sample pack cannot sustain a generated role, and a failed built-in load can still trigger the reader’s silent fallback. Host note files, custom packs and SF2 have no held-backing guarantee. The public mixer and host contract await T3.
- **For the ABC guide** No change to ABC import.

## Open questions

None for T1. Independent review, CI and lead merge authority remain pending.
