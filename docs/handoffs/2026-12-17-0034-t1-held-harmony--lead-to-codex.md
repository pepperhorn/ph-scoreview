# Handoff 0034-t1 — Held backing and silent reference (lead → Codex)

- **Date** 2026-12-17 · **Type** dispatch · **Status** open · **Ledger** 0034
- [Spec AC1](../specs/0034-timed-harmony.md) · [Plan T1](../plans/0034-timed-harmony.md) · [Intake](2026-12-17-0034-first-songs--firstsongs-to-lead.md)
- **Base commit** cefb15c74d8ea746a5e70dacc30cf96e9f63a798 · **Branch** orch/0034-t1-held-harmony · **Worktree** T3 · **Port** 5541 · **PR** draft when ready

## Goal

Prove in a real reader that hidden piano and acoustic bass can sound continuously from timed harmony while an optional stacked reference stays silent. Gate all later tasks on this proof.

## Context you need

Read the approved plan including Verification risks. GBrain projects/scoreflow-music-reader/timed-harmony-0034 and projects/scoreflow-music-reader/playback-follow-0032. Use only committed main as base. Keep 0031 parked. The separate kit upgrade is outside scope.

## Scope

**Files you own** under packages/pepperscore/src are lib/harmony/**, lib/notation/**, lib/playback/**, lib/{score,import,import.worker,import-protocol,render,sounds,sound-players,fluid-player,audio-engine,verovio-runtime,verovio.worker,verovio-protocol}.ts and components/PepperScore.tsx. Also own validation/harmony*, root package.json only for test:harmony and wiring it into test:validation, this acknowledgement and the matching return handoff. No other changes.

Use an internal React context, off by default. A tracked validation host supplies the options. Keep public component and pepperscore/audio types unchanged, including AudioPlayer.start. Use private sustain handling only for generated backing. T1 covers bundled FluidR3 only. Host note-file sources are deferred, document their limits. No consumer, dependency, CI workflow, publishing, deployment or public API edits.

## Acceptance criteria

- [ ] AC1 worker and direct parse agree on authored events independent of melody onsets. Forward a separate bounded harmony result without changing Score or the frozen oracle.
- [ ] Synthetic concert treble fixture, silent pickup then eight-second C through an empty bar and repeated symbol. Change to G7 at an offset in a rest, then explicit silence. For this test use C4 E4 G4 over C2, G3 B3 D4 F4 over G2, all sounding pitches. These are fixture registers only. Count one simultaneous attack per pitch per role per span. No arpeggiation.
- [ ] Real reader shows optional stacked Chord reference below melody. Toggle it mid-hold without stopping, retriggering or changing cursor target. Mute backing without hiding stack. Preserve default one-shot behaviour and public types.

## Verify with

Run npm ci and npx playwright-core install chromium in the worktree. Build the unchanged base first and retain public declarations outside the checkout for comparison.

**Broken control required before merge** Temporarily drop hidden backing or route reference into audio. Run npm run test:harmony and require the corresponding missing audio or duplicate attack assertion to fail. Restore your own temporary change and record both runs. No committed fault injection.

**Candidate required before merge** Run npm run check && npm run build && npm run test:manifest && npm run test:validation. Run npm run test:harmony && npm run test:parser-diff && npm run test:api && npm run test:audio && npm run test:clock-embed && npm run test:playback-follow. Compare emitted public entries including reachable props and audio contracts with base. Exercise the real MusicXML import worker and browser host, measure stack bounds, cursor and attack counts during toggles. With melody muted isolate each backing role through the actual graph using the tracked complete FluidR3 samples. Measure RMS at 7–7.8 s above −60 dBFS and within 40 dB of early RMS at fixed gain. Check below −80 dBFS 150 ms after release, inspect loop seams for clicks. Record actions, measured levels and evidence, including limitations. Run orch-deslop and repeat verification per skill.

## Known gotchas / decisions already made

Samples end around 3.14 seconds. Sustain a smooth attack-free region without replaying the attack. Ordinary visibility changes can stop playback. Use independent layout invalidation. Keep audio-only roles out of view discovery, inference, controls, cursor and PDF.

## Open questions

None for T1. Report a failed integration assumption before expanding scope.

## Receiver ack

Codex, 2026-12-17. I will prove AC1 in the real reader from dispatch 027e484. I will carry timed MusicXML changes separately from Score, sustain only the hidden FluidR3 backing, and keep the optional treble stack independent of playback and the melody cursor. I will compare both public entries against the unchanged build, measure audio and layout in Chromium, break the backing as a control, restore it and repeat verification after cleanup. Only the listed T1 files are in scope. No open questions.

GBrain context: projects/scoreflow-music-reader/timed-harmony-0034 and projects/scoreflow-music-reader/playback-follow-0032.

## Return

Write 2026-12-17-0034-t1-held-harmony--codex-to-lead.md with proof per criterion, tested SHA, environment, negative control, decisions and remaining gaps. Include any ABC impact. Push only the task branch and open a draft PR to main with links to both handoffs, plan and spec. No merge or watching.
