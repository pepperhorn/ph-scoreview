# 0037 — Recover lost guitar TAB mirrors from Sibelius

- **Status:** draft · [Ledger](../wip/LEDGER.md) 0037 · Plan deferred
- **Author:** lead · **Date:** 2026-12-18

## Problem

First Songs tested a private Sibelius 26.11 MusicXML 3.0 export in Chromium on [#107](https://github.com/pepperhorn/ph-scoreview/pull/107) at a878dba with Part Roles and the external clock. One Acoustic Guitar [ACC] P1 contained two octave-down G clefs, 42 matching attacks each and no TAB clef, tuning or note frets. The 240 frets in 44 harmony frames describe chord diagrams. Both hidden rows played, giving 84 attacks. The upstream explicit TAB control restored one row with all 42 original P1-1 attacks. This is a proposed extension of [Part Roles](0034-part-roles.md) and [guitar TAB](guitar-tab.md).

## Goals and non-goals

Let an editor identify a lost display mirror independently of role and musical function. Keep deliberate unison and separate players intact. No source rewrite, automatic deduplication by similarity, new instrument or change to disabled imports.

## User-visible behaviour

- With role processing and a separate mirror opt-in enabled, allow a final whitespace-delimited [TAB] alone or beside one final role token in either order, ASCII case-insensitive. Prefer Guitar [TAB] [ACC] so existing role-only readers still see [ACC]. Keep ordinary final-token parsing when mirror processing is off. Never interpret interior or unknown tokens. Reject conflicting or repeated hints without suppressing sound. Clean accepted suffixes only in display labels and name inference. Preserve explicit instrument assignments.
- Sibelius can give both staves one part-name. A part-wide hint proposes staff 1 as source and 2 as mirror only for exactly two matching guitar staves in the same source part. Require complete agreement in sounding pitches, attack multiplicity, relative starts, ends, expression and voice structure throughout, allowing a consistent voice renumbering. Reject distinct instruments, players or independent voices. A marker alone cannot pair separate parts.
- For a lost suffix or different order, propose a host staff override such as `{"parts":{"P1":{"staves":{"2":{"tabMirrorOf":1}}}},"version":1}`. The same staff mapping can live in the embedded part metadata without the parts wrapper. Source staff numbers are one-based within the MusicXML part. Here the reader IDs are P1-1 and P1-2. Host overrides embedded, then suffix. Explicit false vetoes inference. Missing, cyclic, self, conflicting or mismatched links leave both independent with a diagnostic. No name-based identity.
- Prefer valid authored TAB and tuning. Preserve existing explicit links. For missing note positions use tab/fret-assign.ts and the guitar tuning through tab/tab-parts.ts. Never source note positions from harmony frames. Flag impossible assignments without changing pitch or dropping independent notes. Unmarked exact duplicate candidates receive a review warning only.
- A validated mirror uses tabOf before role projection and playback. The source owns sound, mixer, cursor timing and backing function. Support notation, TAB or both on screen and in print. Source visibility and print policy apply to both by default. Hidden [ACC] stays audible, silent references stay silent. Changing views never retriggers audio.

## Constraints and acceptance criteria

Use synthetic fixtures in unit and browser suites. Keep private exports outside the repo. Check direct and worker import, both clocks, PDF and existing TAB, harmony and role regressions.

- [ ] AC1 — Recreate the reported 12 bars at 96 bpm over 30 seconds. Both suffix orders and a staff mapping without suffix produce one guitar mixer row and 42 events identical to P1-1 in pitch, onset, release and velocity. Check both views visible, hidden [ACC], mute, seek, transpose and no octave drift.
- [ ] AC2 — Remove [TAB] and mapping. Warn once, retain two rows and 84 events despite frame frets. Test different players in unison, distinct voices, one differing note or duration, invalid links and opt-out. Never suppress either stream.
- [ ] AC3 — True six-string TAB with E2 A2 D3 G3 B3 E4 and authored string/fret choices retains them and plays once. Compare generated positions against sounding pitch. Test conflicting metadata, invalid frets and unavailable positions.
- [ ] AC4 — Exercise reversed staff overrides, host veto, dropped suffixes, duplicate tags, interior text and disabled options. Compare labels, instrument, events, mixer, engraving and saved state to legacy behaviour when disabled.

## Open questions

Confirm the opt-in and wire spelling through separate API review, including whether the strict two-staff shortcut is sufficient or every pair should require explicit staff IDs. No change to the current 0034 contract is assumed.
