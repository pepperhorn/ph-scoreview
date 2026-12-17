# 0034 — Timed harmony, backing and chord references

- **Status** approved direction, 2026-12-17 · **Author** PepperScore lead
- **Ledger** 0034 · [Plan](../plans/0034-timed-harmony.md) · [Confirmed contract and profile table](../handoffs/2026-12-17-0034-first-songs--firstsongs-to-lead.md)

## Problem

MusicXML harmony can change between melody attacks. Import currently attaches a label to coincident notes. Filtering playback by visible staves also silences hidden parts. Students need audible backing independently of the notes, frames or TAB they are reading.

## Goals

[Part Roles v1](0034-part-roles.md) is the shared binding and projection contract for authored parts, individual staves and generated backing, including ensemble practice without harmony generation. Its R1–R4 checks are normative.

Use one concert-pitch edition and one ordered set of authored harmony events. Let a host opt in to accompaniment, a reference below the melody and diagrams. Keep existing scores unchanged when absent. The linked contract's twelve rows and examples are normative.

## Non-goals

No catalogue, membership, saved-song storage, account logic, score publishing, app migration, new solo guitar arrangement, expression changes or change to normal hide-and-mute. Hosts map immutable CRF IDs to profile IDs, keep one WWWO My Toolkit Song entry per member and store view preferences separately. No consumer writes.

## User-visible behaviour

- Proposed additive reader option `accompaniment` defaults off. On opt-in use the single Part Roles resolver for explicit melody/harmony source and authored chord/bass staff bindings, edition identity, profile, reference visibility, shape data and frame mode. Select actual staff IDs from the `onReady` callback’s `parts` array (e.g. `P1-1`, `P2-1`), including for TAB overrides. Validate bindings, report gaps and suppress ambiguous generation. Use the existing instrument/range and notation settings. Expose typed mix changes and resolved event data for external hosts. Exact names subject to API approval.
- Melody on and visible. Held Chords and acoustic Bass on with stable individual gain/mute rows even when hidden. Explicitly bound authored accompaniment takes precedence by musical function. Preserve authored rhythms. Skip automatic backing for authored piano editions without explicit request. Never infer harmony from generated staves. Ordinary unbound parts retain existing behaviour.
- Melody view hides accompaniment. Arranged view can show LH or second player's guitar TAB. Single-note players get a separate **Chord reference** staff directly below the melody, stacked in their clef at each change. No extra sound, arpeggiation or forced slash label. Reference visibility and mixer state are independent. Print the independently selected notation, excluding audio-only tracks.
- Guitar and ukulele support Off, Strip, Above chords and Both. Deduplicate strip by resolved shape in first-use order, keep inline changes anchored and reserve space before pagination. Compact strip on narrow screens. Keep chord text and accessible string, fret and fingering descriptions. Report unresolved shapes visibly and to host.

## Constraints

Preserve source spelling, quality, specified bass and enharmonic intent. Resolve concert pitch once before separate written and sounding projections. Phrase fitting may change octave. A student reference inversion never changes the backing. Keep instrument, edition and revision independent of mutable display labels. External clock remains host-owned and schedules no native audio. No additional runtime card dependency required when the host supplies pinned Chordl data.

## Acceptance criteria

- [ ] AC1 — In a minimal MusicXML reader, a silent pickup precedes C. Hidden held piano C and acoustic C bass sound simultaneously. Extend across an empty bar and repeated C until a G7 offset during a rest, then stop at explicit silence. Count one attack per pitch per role per span. Show and hide the silent stack mid-hold without another attack. Muting backing leaves the stack visible. Measure actual audio output and scheduled events. With melody isolated and a hold of at least eight seconds, both backing roles must remain audible into the last second without retriggering, then release smoothly to silence. Preserve ordinary sample decay outside generated backing.
- [ ] AC2 — Preserve exact score positions through divisions changes, backups, forwards, tuplets, pickup length, rests, offsets, repeats/endings, loop boundaries, speed and tempo. Start only at marked harmony. Seek into sustain restores only the remainder. Pause, stop, seek, reload and key change cancel stale audio, including pending loads. Here looping means written repeats and backward host seeks, with no new loop UI or API. No drift or previous-pass leaks. A missing backing voice must leave the melody and other available roles playable and report the affected role.
- [ ] AC3 — Test independently muting and changing gain for Melody, Chords and Bass, switching views with stable mix, ordinary hide-and-mute, matching authored parts, authored piano opt-in, and notation plus matching TAB. Each authored track sounds once. Generate only missing functions as defined in Part Roles v1. Mix state survives redraws and view changes in the current arrangement. The host owns persistence across sessions and arrangements. No new saved-file fields. Audio-only rows never become staff controls, cursor targets, harmony inputs or PDF staves. External host receives mix and event changes without native duplication. Existing clock, follow and expression fixtures stay intact.
- [ ] AC4 — Exercise all twelve mapped profiles in the handoff with sounding range, phrase, written clef, key, chord, slash and TAB eligibility assertions. Include re-entrant ukulele, violin/cello finger TAB, bass and tenor octave conventions, separate LH limits. Ukulele is an accompaniment profile using existing TAB tunings, separate from the public InstrumentId union. Melody limits do not constrain approved fretted shapes, including the F4 atop guitar F/C. For closed reference stacks first honour a feasible explicit chord-tone bass. Otherwise try all feasible root octaves before inversions. Rank by lowest inversion number, then absolute distance of mean sounding MIDI pitch to the midpoint of the selected range, then sum of absolute movements between corresponding sorted voices, then lowest bottom note. For unequal counts compare shared voice indices. Omit movement for the first stack. Keep non-chord and unplaceable slash bass on the separate bass track. Flag impossible stacks without dropping quality or rewriting labels. Beginner trumpet F7 uses concert A3 C4 E♭4 F4 for the silent reference, written B3 D4 F4 G4 with G7 and sounding F bass. No sounding reference notes.
- [ ] AC5 — Piano plays complete triads, sevenths, sixths and suspensions. F/C places C below F and A. F/G retains separate G bass. Guitar-top3 F/C uses G–B–E frets 2–1–1, A–C–F plus independent C bass. Muting bass preserves the frame. One resolved shape drives audio, TAB and frame. Resolve occurrence override before song default before approved card. Distinguish top-three, six-string beginner and ukulele. Unsupported, stale or missing shapes preserve text, emit diagnostics and never substitute a different fingering.
- [ ] AC6 — Verify all four modes on wide and narrow screens and in print. Check inline anchors at actual changes, reserved height, clipping, collisions, first-use order and accessibility. Frame visibility cannot alter pitches. Changed capo or key invalidates lookup.
- [ ] AC7 — Stable song, edition, source-event and occurrence identities. Validate source, generator, card index, overrides and library version against one revision. Carry card ID, tuning, base fret, string/fret positions and fingerings. Reject stale chord edits. Regenerate deterministic fixtures in validation and compare melody, expression, bar lengths, harmony and pitches. Hosts own asset publication and feedback metadata.
- [ ] AC8 — Run the handoff examples as small reproducible fixtures. Hot Cross Buns C/G7, Three Blind Mice equivalent triplet and 6/8 pulses, Happy Birthday pickup and F/C, Saints Fm6 C/G F/G, Danny Boy mid-bar B diminished, Für Elise authored LH. Include disabled-mode parity, external clock, print and fresh consumer type checks. Document which evidence uses synthetic excerpts.

- [ ] AC9 — Pass R1–R4 of [Part Roles v1](0034-part-roles.md) in both role-only and combined accompaniment use where applicable.

## Open questions

None for the approved musical direction. Public interface and dependency changes require human approval before merge under AGENTS §5a. Do not assume an unverified six-string card is approved.
