# 0038 — MusicXML measure-repeat playback across instruments

- **Status:** draft · [Ledger](../wip/LEDGER.md) 0038 · Plan deferred
- **Author:** lead · **Date:** 2026-12-18

## Problem

First Songs reported a Sibelius 26.11 MusicXML 3.0 export with eight drum attacks in bar 1, a one-bar repeat start in bar 2 and whole-rest placeholders through bar 12. The external clock received eight attacks versus 96 in a written-out control. The private file stays upstream. At a878dba the reader has no explicit measure-repeat playback handler. This issue stands independently of Part Roles, TAB recovery and [#107](https://github.com/pepperhorn/ph-scoreview/pull/107).

## Goals and non-goals

Recover one-, two- and four-measure patterns for every instrument, including hidden audible parts. Preserve the source XML, printed repeat signs, layout, PDF and score length. Exclude new notation authoring, barline navigation changes, beat repeats and multi-measure rest expansion.

## User-visible behaviour

Follow the [MusicXML measure-repeat definition](https://www.w3.org/2021/06/musicxml40/musicxml-reference/elements/measure-repeat/) and [measure-style staff scope](https://www.w3.org/2021/06/musicxml40/musicxml-reference/elements/measure-style/). The start element's text gives the pattern length N. Slashes control appearance. A stop takes effect before its bar, ignoring its text. Without a stop, end at the last measure of that part. A numbered style applies only to its staff. An unnumbered style covers the part's staves. Never copy another part's notes.

MusicXML expects the events to be written out. Preserve explicit music exactly once, including variations. For compatibility, recover a missing pattern only on an unambiguous full-measure rest placeholder within an active span. Any written playing voice on that staff in the destination bar takes precedence for the entire staff-bar. Preserve partial or mixed rests and flag uncertain omissions. Never layer inferred events over authored material.

For a start at S, snapshot bars S−N through S−1 on the affected staff. Destination D takes slot (D−S) modulo N, anchored to D. Preserve rests in the pattern, voice identity, stacked notes, percussion mapping, articulations, ties, local offsets and dynamics. Apply destination tempo, explicit overrides and transposition once. Avoid copying navigation or global directions. Resolve in score order before unfolding normal repeats. Keep cursor targets on the destination visit, using a measure anchor when the symbol has no notehead. Hidden parts cannot take the cursor.

## Constraints

Inspect notation/musicxml-source.ts and playback/timeline.ts and both clock consumers under packages/pepperscore/src. Use a shared, bounded playback representation. Reject unsupported counts, insufficient or unresolved history, conflicting starts, stray stops and incompatible bar lengths with a scoped diagnostic. Keep authored events, do not extrapolate, recurse or extend the part. Leave unaffected staves running.

## Acceptance criteria

Use synthetic MusicXML only. Pair every recovery fixture with an independently written-out score. Compare native player calls and external-clock schedules by track, pitch or drum key, onset, release, duration, velocity and multiplicity. Check rendered native audio for missing or doubled attacks and verify the external clock starts no native audio.

- [ ] AC1 — At 96 bpm in 4/4, eight drum eighths then eleven full-bar rests, start 1 in bar 2 and no stop. Assert 96 attacks across 30 seconds, including the last bar. Reproduce the reported eight on the broken path.
- [ ] AC2 — Cross N = 1, 2, 4 with percussion, pitched solo, stacked chords and polyphony. Use distinguishable slots, two cycles and a stop before a distinct final bar. For N = 2 expect A B A B A B X. For N = 4 expect A B C D A B C D A B C D X. Vary slashes independently. Include tuplets, rests, ties, velocity changes, offsets, changed divisions and a destination tempo change.
- [ ] AC3 — Repeat only staff 2 of a piano under an independent RH and another playing part. Repeat both with no staff number. Include different simultaneous pattern lengths, hidden audible accompaniment, mute and silent reference controls. Check unchanged independent tracks and a shorter part ending before the score.
- [ ] AC4 — Seek inside each cycle and into a held note, compare remaining sound and cursor with the control, pause, resume and stop without stale attacks. Verify explicit stop with a silent destination too. Confirm symbols remain on screen and in PDF.
- [ ] AC5 — Already written notes, a variation, partial voices and malformed cases obey the safety rules. Check barline repeats around a phrase, multiple-rest alone, unmarked rests and disabled roles. Verify direct and worker import parity and run harmony, clock, parser-diff, PDF and full validation.

## Open questions

Confirm the proposed conservative placeholder rule before implementation. A genuine whole-bar silence under a still-active repeat sign can be indistinguishable from a lost pattern. Preserve explicit stops and diagnose recovery so editors can review it.
