# Handoff: 0034-t4 — Twelve profiles and written references (lead → Codex)

- **Date:** 2026-12-20
- **Type:** dispatch · Kind impl · Risk high
- **Ledger:** 0034 · **Spec:** [timed harmony](../specs/0034-timed-harmony.md) (AC4, AC5, extension contract) and [Part Roles](../specs/0034-part-roles.md) · **Plan:** [T4](../plans/0034-timed-harmony.md), approved blob 6f5d1167f8dc30b0d74aa757579eb855d3f35042, spec blob 4a1e718784cba942de6eab902d16b7dc935c0d0e
- **Branch:** orch/0034-t4-profiles · **Worktree:** created by T3
- **PR:** draft against main
- **Base commit:** 06dd819cf78d4d759c6476accad91e147beffdbc. Branch from the dispatch commit named in your brief.
- **Port (if running a server):** 5544
- **Status:** closed · merged a72f118

## Goal

A host can name one of twelve instrument profiles and a range level for the accompaniment. The melody view, the silent chord reference, its clef and key, the chord labels and the slash spelling then all match that student's instrument, on screen and in the PDF. What sounds does not change. With no profile, output is identical to today.

## Context you need

- The plan's T4 section is the task. It names the projection seam, selector cases and negative controls. The spec's extension contract holds the ranges and rules. Use both verbatim.
- [T3 return](2026-12-18-0034-t3-reader-roles--codex-to-lead.md) describes the reader, overlay and persistence you extend, and has a focused runner for negative controls.
- [First Songs contract](2026-12-17-0034-first-songs--firstsongs-to-lead.md) has the profile table and the trumpet example.
- GBrain: projects/scoreflow-music-reader/timed-harmony-0034.

## Scope

- **In:** plan T4 only. Export `AccompanimentProfile`, add `accompaniment.profile` and `accompaniment.rangeLevel`.
- **Out:** card shapes, chord voice, frames (T5, T6), the suggestions table, 0031 expression work, consumers, dependencies, version bumps, publishing.
- **Files you own:** the plan's T4 Owns list, this handoff's ack and your return handoff.
- **Do not touch:** packages/pepperscore/src/lib/{verovio-runtime,verovio.worker,verovio-protocol,render}.ts and adjacent tests (reserved for 0036), instrument-model.ts, instruments.ts, InstrumentChooser.tsx, saved-file enums, the ledger, the spec and the plan. If a reserved or unowned file turns out to be essential, stop and report the smallest edit.

## Acceptance criteria

- [ ] Every T4 acceptance item and selector case in the plan, each with its expected value written independently of the selector.
- [ ] Omitted profile equals T3 output on screen, in audio, in PDF and in saved records.
- [ ] Screen and PDF both show the right clef, key, label and stack for trumpet and for piano left hand.
- [ ] Profile overlay: the reload, changed-profile, As written, other-pick and removal cases in the plan. Also replace the document in the same mounted reader with the same arrangement, edition and revision, and confirm the session pick clears. The whole saved parts record is unchanged throughout, including after an unload with the profile active.
- [ ] Public declaration gate passes against the dispatch commit, with only the three T4 additions.

## Verify with

```bash
npm ci && npx playwright-core install chromium
npm run check && npm run build && npm run test:manifest
npm run test:harmony && npm run test:api && npm run test:instrument-switch && npm run test:tab && npm run test:transpose && npm run test:pdf
npm run test:validation
git diff --check main...HEAD && git diff --stat main...HEAD
```

**Must not break:** no extra attack and no changed sounding pitch or schedule when a profile is set or changed. Compare playback events with and without a profile.

**Negative controls:** the five in the plan, one at a time on a disposable copy. Record the failing assertion, then the pass after restoring. Both are required before merge. Never commit a fault.

## Known gotchas / decisions already made

- This machine is often heavily loaded by other projects. Under load above 30, `test:harmony` times out at validation/harmony.mjs:85 on unchanged main, and the large-score highlight and editor redraw limits can miss. Never change a threshold. Rerun the single suite when load drops, and record the load and every attempt.
- An unknown profile or level rejects the accompaniment request as a unit, as T3 does for any invalid field.
- The overlay reload rule is a lead decision drawn from the approved T3 contract. List it in your return for the human's merge review.
- Rebuild before testing a PDF overlay change, since the PDF suite serves built output.

## Open questions

None blocking. If the spelling-plan seam can't carry the reference clef and key without a reserved file, stop and say so.

---
## Receiver ack

Codex, 2026-12-20. Verified clean dispatch HEAD `ed7eced1ac077b0922c3395b8c26e25a57f46bbc` and the approved plan and spec blobs. I own T4 and the two handoffs. I will write the fixed selector cases first, carry written clef and key through the existing spelling plan, and prove the profile overlay leaves audio and saved parts intact. The return will include the five negative controls, built declaration comparison and local validation. GBrain context: `projects/scoreflow-music-reader/timed-harmony-0034`.
