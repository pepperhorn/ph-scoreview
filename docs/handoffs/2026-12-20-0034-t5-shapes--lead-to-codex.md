# Handoff: 0034-t5 — Pinned shapes, resolver and sound (lead → Codex)

- **Date:** 2026-12-20
- **Type:** dispatch · Kind impl · Risk high
- **Ledger:** 0034 · **Spec:** [timed harmony](../specs/0034-timed-harmony.md) (extension contract, "Shapes and frames", "Card verification and missing shapes"), blob b1ae5c107b4b23a3f53a080cd2be2872d8513ad1. It differs from the reviewed blob 089bf697 only in the "What sounds" rule, which the human changed for 0041 · **Plan:** [T5](../plans/0034-timed-harmony.md), approved blob e50888f5657427cebcb3420b684852c315ad21e1
- **Branch:** orch/0034-t5-shapes · **Worktree:** created by T3
- **PR:** draft against main
- **Base commit:** c4315f59b3943e97127654f91c139624806196a0. Branch from the dispatch commit named in your brief.
- **Port (if running a server):** 5545
- **Status:** closed · merged b04a8f1

## Goal

A host can ask for guitar or ukulele chord cards as the backing voice and supply a bundle of approved shapes. Each chord plays the exact pitches of its card, per repeat visit where the bundle says so. A chord with no usable card plays on piano and is reported to the host. With no `chordVoice`, output is identical to today.

## Context you need

- The plan's T5 section is the task. The spec sections above hold the normative digest formats, lookup key, order of checks, missing-shape and repeat rules. Use both verbatim.
- [First Songs T5 evidence](2026-12-17-0034-first-songs--firstsongs-to-lead.md#t5-evidence--introductory-card-mapping) has the five pinned vectors.
- [T4 return](2026-12-20-0034-t4-profiles--codex-to-lead.md) and [0041 return](2026-12-20-0041-profile-pick-sound--codex-to-lead.md) describe the profile overlay and the session pick you must leave unchanged.
- Chordl fb1c126 is in the local checkout ~/chordl. Read it with `git show` only. Tests must not need it.
- GBrain: projects/scoreflow-music-reader/timed-harmony-0034.

## Scope

- **In:** plan T5 only. Export `CardFace`, `CardShape`, `ShapeChoice`, `ShapeBundle`. Add `accompaniment.chordVoice`, `accompaniment.shapes`, `PartRoleDiagnostic.missingShape` and `PartPlaybackEvent.gmSoundfont`. The human approved all of these.
- **Out:** accompaniment TAB and the generated `visible` and `print` change (T9), frames and `frameMode` (T6), storing or emailing gaps (0042), the suggestions table, 0031, consumers, dependencies, version bumps, publishing.
- **Files you own:** the plan's T5 Owns list, this handoff's ack and your return handoff.
- **Do not touch:** packages/pepperscore/src/lib/{verovio-runtime,verovio.worker,verovio-protocol,render}.ts and adjacent tests (reserved for 0036), the saved-file schema, the ledger, the spec and the plan. If an unowned file turns out to be essential, stop and report the smallest edit.

## Acceptance criteria

- [ ] Every T5 acceptance item in the plan, each with its expected value written independently of the resolver.
- [ ] No `chordVoice` equals the dispatch commit in mix, events, native audio, screen, PDF and saved records.
- [ ] The README lets a producer build a valid bundle with no access to this repo: lookup key algorithm and quality table, digest strings, fixed reasons, event IDs, who verifies what, and the golden bundle.
- [ ] Public declaration gate passes against the dispatch commit with only the T5 additions, and fails on an injected extra optional member.

## Verify with

```bash
npm ci && npx playwright-core install chromium
npm run check && npm run build && npm run test:manifest
npm run test:harmony && npm run test:api && npm run test:audio && npm run test:clock-embed && npm run test:parser-diff
npm run test:pepperscore
node validation/harmony-declarations.mjs BASE_DIST CANDIDATE_DIST t5
git diff --check main...HEAD && git diff --stat main...HEAD
```

GitHub CI covers the full validation suite.

**Must not break:** independent bass, authored owners, profile and pick behaviour, mute and gain on the Chords track, and today's engraved keys.

**Negative controls:** those in the plan, one at a time on a disposable copy. Record the failing assertion, then the pass after restoring. Never commit a fault.

## Known gotchas / decisions already made

- Start from the unfolded concert tonic when working out the interval. Written `Cb` on a B♭ trumpet becomes `Bbb`, then `A` at zero shift. Keep it as a regression case.
- A cross-bar offset moves an event's position, but its generated ID keeps the original source bar and ordinal. Show this in the README example.
- For the double-BOM case, assert that exactly one U+FEFF is left in the text given to the digest.
- `test:harmony` can fail on "Missing audio capture" when the recorder drops samples (S62). Rerun the suite alone, record it, and keep the 98% floor.
- This machine is often heavily loaded by other projects. Never change a threshold or stop their processes. Rerun a timing-only miss alone when load drops, and record every attempt.

## Open questions

None blocking.

---
## Receiver ack

Acknowledged on dispatch `59778bb1686c1e50531ee7bf144d8740dee4850b`. Both document blobs match. I will implement T5’s verified card lookup and per-visit playback within the assigned paths, preserve the profile pick from #111, and compare the omitted-voice behaviour and public declarations against dispatch. The return will record the independent vectors, each isolated negative control and any remaining evidence gaps. No blocking questions at acknowledgement.
