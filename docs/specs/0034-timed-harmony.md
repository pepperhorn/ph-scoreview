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

## Accompaniment extension contract

The human approved the teaching ranges and the shape and frame contract on 2026-12-19, as proposed in the [T3 return](../handoffs/2026-12-18-0034-t3-reader-roles--codex-to-lead.md#proposed-extension-for-t4t6). This section is now the normative copy. Any other public name, field or behaviour returns to the human.

```ts
import type { Accompaniment, PartArrangement, PepperScorePartRoles, RangeLevel } from 'pepperscore';

type AccompanimentProfile =
  | 'piano' | 'guitar' | 'bassguitar' | 'ukulele' | 'violin' | 'cello'
  | 'flute' | 'clarinet' | 'alto-saxophone' | 'tenor-saxophone' | 'trumpet' | 'trombone';
type FrameMode = 'off' | 'strip' | 'above-chords' | 'both';
type CardFace = 'guitar-top3' | 'guitar' | 'ukulele';
type Digit = 1 | 2 | 3 | 4;
type CardShape = {
  cardId: string;
  cardRevision: string;
  face: CardFace;
  cardSymbol: string;
  shapeHash: string;
  pitchHash: string;
  baseFret: number;
  strings: readonly { string: number; openMidi: number; fret: number | null; finger?: Digit }[];
  barres: readonly { fromString: number; toString: number; fret: number; finger: Digit }[];
};
type ShapeChoice = {
  chord: string;
  concertKey: string;
  capo: number;
  shape: CardShape;
};
type ShapeBundle = PartArrangement & {
  version: 1;
  songId: string;
  sourceHash: string;
  generatorHash: string;
  cardIndexHash: string;
  overridesHash: string;
  libraryVersion: string;
  overrides: readonly (ShapeChoice & { eventId: string; occurrence: number })[];
  songDefaults: readonly ShapeChoice[];
  approvedCards: readonly ShapeChoice[];
};
type ExtendedPartRoles = Omit<PepperScorePartRoles, 'accompaniment'> & {
  accompaniment?: Accompaniment & {
    profile?: AccompanimentProfile;
    rangeLevel?: RangeLevel;
    chordVoice?: 'piano' | CardFace;
    shapes?: ShapeBundle;
    frameMode?: FrameMode;
  };
};
```

Release the fields with the task that implements them, so the reader never accepts an option it ignores. T4 exports `AccompanimentProfile` and adds `profile` and `rangeLevel`. T5 adds `chordVoice`, `shapes` and the card and bundle types. T9 unlocks `visible` and `print` on the generated chords binding. T6 adds `frameMode` and `FrameMode`.

### Profiles and teaching ranges

- The host maps immutable CRF instrument IDs to a profile. An omitted `profile` keeps T3 behaviour exactly. An unknown profile or level makes the accompaniment request invalid. It is rejected as a unit with a diagnostic, as T3 already does for any invalid field.
- Level is `accompaniment.rangeLevel`, otherwise the reader's level, otherwise intermediate.
- Ten profiles use the existing sounding ranges, clefs and transpositions of the matching instrument. Two have their own inclusive limits, in sounding pitch.

| Limit | Beginner | Intermediate | Advanced |
| --- | --- | --- | --- |
| Ukulele melody, treble clef, re-entrant | C4–C5 (60–72) | C4–E5 (60–76) | C4–A5 (60–81) |
| Piano left-hand reference, bass clef | C3–C4 (48–60) | G2–E4 (43–64) | C2–G4 (36–67) |

- Ukulele strings stay in G4 C4 E4 A4 order (67, 60, 64, 69). It adds no GM voice, `InstrumentId`, `SwitchInstrumentId`, editor choice or saved value.
- A piano left-hand stack spans at most an octave (12 semitones). The limits place the silent bass-clef reference only. They never rewrite an authored left hand, its rhythms, or the sounding piano and bass registers. The right-hand melody keeps the existing piano range.
- Melody limits never constrain an approved fretted shape. A stack that can't fit is flagged with its event and left out of the reference, with its chord label and backing unchanged.
- Build candidates from the chord tones T3 already derives. Build the root-position stack first, with added 9ths, 11ths and 13ths at their compound interval above the root. Never drop them or fold them into the octave. Each inversion then raises the lowest tone of that stack by octaves until it is above the rest, as T3 does, so in an inversion the root can sit above the 9th. Reject a candidate that leaves the limits or, for the piano left hand, spans more than an octave. Flag the chord only when no candidate remains.
- The profile takes the place of the host's existing instrument setting for the bound melody staff, as a session overlay under the approved T3 rule that the host owns preferences across sessions. On load the current profile applies, whatever was saved. An explicit reader pick on that staff, including As written, overrides it for the session. A changed profile or a new arrangement, edition or revision clears that pick. Picks made while a profile is active are not saved. Removing the profile restores the saved switch state unchanged.
- What sounds (human decision, 2026-12-20): an instrument pick on the profiled staff changes the melody's sound and playback exactly as the same pick does with no profile at the range level shown on screen, and As written plays the source sound. Once an instrument is picked, the melody sounds at the octaves drawn, including the reader's octave moves. This lasts for the session and is not saved. The profile itself never changes what sounds, and neither does a level change with no instrument pick. Generated backing is never affected. The reference, its clef and key, the chord labels and slash spelling all follow that staff's resolved instrument and pitch view, so they can't disagree. All come from one concert event, transposed once. Piano is the exception on clef: its melody stays treble and its reference is bass clef.
- TAB eligibility comes from the profile table. It doesn't promise a fingering for every pitch in range. Pitches beyond an existing chart or fret limit keep today's behaviour.

### Shapes and frames

- Default chord voice is piano. A card face must be chosen explicitly for fretted backing. `guitar` means the verified introductory six-string choice.
- Match the exact lookup key: canonical chord including slash, concert key, capo and face. A changed key or capo needs a new lookup. Resolve a source-event and performed-occurrence override before a song default, before an approved card.
- Number strings from 1 at the treble edge and store them in playing order. Frets are absolute from the capo, zero is open and null is muted. Validate positions, fingers, barres, base fret and realised pitch hash. Reject stale or conflicting entries. Keep the chord text and report missing shapes visibly and to the host. The rules below say how.
- One resolved record drives pitches, TAB and frame. For the approved F/C override, the F top-three card keeps the F/C label and uses G–B–E frets 2–1–1 (A–C–F) with an independent C bass. There is no general slash stripping.
- Frame mode defaults to off. Strip uses first-use order, above-chords anchors at changes, and both reserves space for both before pagination. Give accessible fingering descriptions on screen and keep the print layout. Changing frames never retriggers audio.

### Card verification and missing shapes

Human decisions, 2026-12-20: the bundle's producer vouches for the cards; piano plays a chord with no usable card; missing chords must reach a log or email.

**Who checks what.** The producer checks song identity, generator, library version and published card revisions against its approved list. The reader has no such list and can't prove approval. It checks arrangement, edition, revision, `sourceHash`, `cardIndexHash`, `overridesHash`, and each card's structure, `shapeHash` and `pitchHash`. It requires `songId`, `generatorHash` and `libraryVersion` to be well formed and carries them unverified. The README must say so.

**Digests.** All are `sha256:` plus 64 lowercase hex characters over UTF-8 bytes.

- `sourceHash`: the original MusicXML text, or the MXL's selected score member, taken before any parser conversion. Decode as UTF-8, remove exactly one leading U+FEFF in total, and hash the result re-encoded as UTF-8. Line endings and every other character stay. The same score gives the same hash as XML file, MXL or text. The existing saved-file hash is separate and unchanged.
- `shapeHash` and `pitchHash`: Chordl `shape/1` and `pitch/1` at fb1c126, with the face name as the instrument. Compute both for the shape at the entry's own capo. The card ID and revision name the verified source, so an entry derived for another capo keeps them and has its own hashes.
- `cardIndexHash`: `JSON.stringify(["cards/1", entries])` from `approvedCards`. `overridesHash`: `JSON.stringify(["overrides/1", songDefaults, overrides])`. ECMAScript `JSON.stringify` with no spacing is the reference serialization, with no trailing newline.
- An entry is the array `[chord, concertKey, capo, card]`, and an override prepends `eventId, occurrence`. A card is `[cardId, cardRevision, face, cardSymbol, shapeHash, pitchHash, baseFret, strings, barres]`, strings as `[string, openMidi, fret, finger or null]` and barres as `[fromString, toString, fret, finger]`. Sort barres by those values in order, and each list's entries by their own serialized JSON in UTF-16 code-unit order. This covers fingers and barres, which the Chordl hashes omit.
- Strings are listed in physical playing order. Both guitar faces have six, numbered 6 5 4 3 2 1 with open MIDI 40 45 50 55 59 64. `guitar-top3` needs null frets on strings 6, 5 and 4. Ukulele has four, numbered 4 3 2 1 with open MIDI 67 60 64 69. A barre runs from its higher string number to its lower one. Only `pitchHash` sorts pitches, keeping duplicates; playback and TAB keep physical order.
- A published card can leave out a barre's finger. The producer takes it from a pinned source, or approves and records one. Otherwise it leaves the card out and lists the gap.
- T5 publishes valid and tampered test vectors for each digest, for producers to test against.

**Lookup key.** It comes from the structured harmony event, never from the printed label: authors can write any label text, and added or altered notes don't appear in it.

- `chord` is root, quality, changes and slash, for example `F/C`, `Fm6`, `C7(addb9)` or `G7(subtract3)(alter#5)`.
  - Quality by MusicXML kind: major is empty, minor `m`, augmented `aug`, diminished `dim`, dominant `7`, major-seventh `maj7`, minor-seventh `m7`, major-minor `m(maj7)`, diminished-seventh `dim7`, half-diminished `m7b5`, augmented-seventh `aug7`, major-sixth `6`, minor-sixth `m6`, suspended-second `sus2`, suspended-fourth `sus4`, power `5`. Another kind has no key and is reported as unsupported, as today.
  - Each degree adds `(<type><accidentals><value>)` with the MusicXML type, sorted by value and then type. Accidentals are repeated ASCII `#` or `b`.
  - A slash is written only when the event has a bass.
- Key and spelling are decided at the event's final position, after offsets are applied, not from the opening key:
  1. Take the bound staff's key in effect there, including a key given for that staff number, and convert it to concert with the staff's source interval there.
  2. Choose the target key with `viewKey` (notation/respell.ts), the neutral concert profile and the requested flip. Pass zero for any transposition divisible by 12, so a whole octave keeps its card, as the piano backing keeps its register.
  3. Convert the event's root and bass to concert with the event's own source interval, then move both by the spelled interval from that concert tonic to the target tonic.
  4. `concertKey` is the target tonic, plus `m` for minor. Write all names with a capital letter and repeated ASCII `#` or `b`.
- For example, in C♯ major at 0, +12 and −12 the key is `C#`, or `Db` when flipped. Where a score changes from C to F♯ major, +2 gives `Ab` for an event in the new key. The README states this algorithm with its expected strings.
- A held chord keeps the key of its onset.
- Capo is the reader's existing capo setting. It changes which card fits, not the chord, its key or the bass.
- The profile, level, instrument pick and written or concert view never change the lookup. Neither does the melody's TAB tuning.
- A sounding pitch is open string plus capo plus fret. `baseFret` only places the diagram.

**Order of checks.** An unknown `chordVoice` makes the request invalid as a unit, as for any other field.

1. The bundle: `version` 1, all fields present, every list entry an object that can be serialized as above, then identity, `sourceHash` and the two list digests. IDs, revisions and `libraryVersion` are nonempty strings. `generatorHash` has the digest format. Any failure rejects the whole bundle.
2. Each entry whose chord, key, capo and face match the active slot, plus event and occurrence for an override: capo 0–12, the face's exact strings and open MIDI, frets 0–24 or null with at least one string sounding, sounding MIDI 0–127, `baseFret` 1–24, fingers 1–4 and only on fretted strings, barres with ends in order, at least two strings, fret 1–24 and every sounding string under them at or above that fret, with at least one at it. Then `shapeHash` and `pitchHash`. Keep a pinned fingering even when a solver would choose another.

- A tier with no matching entry falls through to the next. A matching entry that is invalid, or a second matching entry in the same tier, blocks that slot: the chord counts as missing and no lower tier is tried. Other slots still resolve.
- An override for an event or performed occurrence that doesn't exist, or whose chord differs from the event's at the same key and capo, is stale. Report and ignore it. Continue lookup at the lower tiers. If a lower tier supplies a usable card, emit no `missingShape` report. If a lower tier blocks the slot or lookup ends without a usable card, apply the normal missing-shape rules.
- Entries for another key, capo or face don't apply and aren't errors.

**A missing shape.** With a card voice chosen and no usable card, the existing piano voicing plays that visit on the same Chords track, with the same gain and mute. Use its sounding pitches even where the reference can't be spelled. A harmony with no piano voicing stays silent and is reported, as today. Bass, melody and authored owners don't change. The chord label stays and no other fingering is shown.

- An accessible status, in minimal and full chrome, says `Shape unavailable for` and names the affected chords. A rejected bundle shows one status for the song instead.
- The mix snapshot's diagnostics hold one entry per distinct chord, key, capo, face and reason, including when the whole bundle is rejected. Reasons are fixed strings listed in the README.
- Explicit silence, and chords played by an authored owner, are not gaps. An omitted `chordVoice` is today's piano behaviour with no shape reports.

**Log or email.** PepperScore reports; it doesn't store or send. The producer's build must also list gaps, which catches them before a student does. The apps save each gap once in CRF Admin and a daily email lists new ones (human decision, 2026-12-20). That is consumer work, tracked as ledger item 0042.

**Additions to the contract.** Approved by the human on 2026-12-20, subject to independent review. Both are optional. Nothing else public is added.

- `PartRoleDiagnostic.missingShape?: { chord: string; concertKey: string; capo: number; face: CardFace }`, so a host can log a gap without parsing the reason text.
- `PartPlaybackEvent.gmSoundfont?: string`, set only when a generated chord uses a different sound from its track, so an external-clock host plays the piano fallback with a piano.

**Sound.** All three faces use the existing nylon guitar, as ukulele TAB does today. Native audio, `onPlaybackEvents` and the mixer use one resolved result. A change of voice, bundle, key or capo cancels active and pending generated audio when the resulting sound differs. Showing, hiding or printing never retriggers it.

The Chords track can hold two voices. They share its gain and mute and count once in the mix. A pitch held across two spans continues only when the voice is the same too. If one voice fails to load, only the chords that need it are silent, and it is reported.

**Repeats.** Each event has its own zero-based count of performed onsets, separate from the bar's count. Only an explicitly performed onset adds to it. When several events fall on the same beat, only the last in source order, the one that sounds, is resolved, counted or reported. Harmony carried over a hold, forward skip or seek keeps the visit that supplied it. A backward entry that restores an earlier chord uses that event's latest performed visit. If it was never performed, as after a skipped ending, use the song default and approved card tiers only. The public `harmony[].occurrence` keeps its present meaning.

### Accompaniment TAB

- Off by default. With a card voice, `bindings.generated.chords` accepts `visible: true` and `print: true`, independently. With piano, or on generated bass, the current refusal stays. The `PartTrack` values and reader controls report and follow them like any other track (human decision, 2026-12-20).
- Draw one TAB staff labelled Chords below the melody and the melody's own TAB, above any silent reference. When the melody is hidden or not printed, it takes the melody's place, and a print of the Chords TAB alone works. Show the resolved strings and frets in playing order at each change. Where the piano plays instead, show no frets and keep the label.
- When passes of a repeated bar resolve to different fingerings, show each one with the passes it applies to, on screen and in print (human decision, 2026-12-20). Place it at the written bar and beat where it takes effect, which for a restored chord is the start of the repeat and not the chord's own onset. Number passes from 1 by how often that place is played. For every pass, use the chord active there after any onset or restore, including one carried in from earlier with no new onset. A pass that falls back to piano is labelled with no frets. Show one when all passes agree.
- The TAB adds no sound, cursor target, harmony input or saved value, and never enters the source score.

## Acceptance criteria

- [ ] AC1 — In a minimal MusicXML reader, a silent pickup precedes C. Hidden held piano C and acoustic C bass sound simultaneously. Extend across an empty bar and repeated C until a G7 offset during a rest, then stop at explicit silence. Count one attack per pitch per role per span. Show and hide the silent stack mid-hold without another attack. Muting backing leaves the stack visible. Measure actual audio output and scheduled events. With melody isolated and a hold of at least eight seconds, both backing roles must remain audible into the last second without retriggering, then release smoothly to silence. Preserve ordinary sample decay outside generated backing.
- [ ] AC2 — Preserve exact score positions through divisions changes, backups, forwards, tuplets, pickup length, rests, offsets, repeats/endings, loop boundaries, speed and tempo. Start only at marked harmony. Seek into sustain restores only the remainder. Pause, stop, seek, reload and key change cancel stale audio, including pending loads. Here looping means written repeats and backward host seeks, with no new loop UI or API. No drift or previous-pass leaks. A missing backing voice must leave the melody and other available roles playable and report the affected role.
- [ ] AC3 — Test independently muting and changing gain for Melody, Chords and Bass, switching views with stable mix, ordinary hide-and-mute, matching authored parts, authored piano opt-in, and notation plus matching TAB. Each authored track sounds once. Generate only missing functions as defined in Part Roles v1. Mix state survives redraws and view changes in the current arrangement. The host owns persistence across sessions and arrangements. No new saved-file fields. Audio-only rows never become staff controls, cursor targets, harmony inputs or PDF staves. External host receives mix and event changes without native duplication. Existing clock, follow and expression fixtures stay intact.
- [ ] AC4 — Exercise all twelve mapped profiles in the handoff with sounding range, phrase, written clef, key, chord, slash and TAB eligibility assertions. Include re-entrant ukulele, violin/cello finger TAB, bass and tenor octave conventions, separate LH limits. Ukulele is an accompaniment profile using existing TAB tunings, separate from the public InstrumentId union. Melody limits do not constrain approved fretted shapes, including the F4 atop guitar F/C. For closed reference stacks first honour a feasible explicit chord-tone bass. Otherwise try all feasible root octaves before inversions. Rank by lowest inversion number, then absolute distance of mean sounding MIDI pitch to the midpoint of the selected range, then sum of absolute movements between corresponding sorted voices, then lowest bottom note. For unequal counts compare shared voice indices. Omit movement for the first stack. Keep non-chord and unplaceable slash bass on the separate bass track. Flag impossible stacks without dropping quality or rewriting labels. Beginner trumpet F7 uses concert A3 C4 E♭4 F4 for the silent reference, written B3 D4 F4 G4 with G7 and sounding F bass. No sounding reference notes.
- [ ] AC5 — Piano plays complete triads, sevenths, sixths and suspensions. F/C places C below F and A. F/G retains separate G bass. Guitar-top3 F/C uses G–B–E frets 2–1–1, A–C–F plus independent C bass. Muting bass preserves the frame. One resolved shape drives audio, TAB and frame. Resolve occurrence override before song default before approved card. Distinguish top-three, six-string beginner and ukulele. Stale overrides are reported and ignored. A blocked or unresolved shape preserves the text, emits a gap diagnostic, plays the piano voicing where one exists and never substitutes a different fingering.
- [ ] AC6 — Verify all four modes on wide and narrow screens and in print. Check inline anchors at actual changes, reserved height, clipping, collisions, first-use order and accessibility. Frame visibility cannot alter pitches. Changed capo or key invalidates lookup.
- [ ] AC7 — Stable song, edition, source-event and occurrence identities. The reader validates source, card index and overrides against one revision. The producer validates generator, library version and card approval. Carry card ID, tuning, base fret, string/fret positions and fingerings. Reject stale chord edits. Regenerate deterministic fixtures in validation and compare melody, expression, bar lengths, harmony and pitches. Hosts own asset publication and feedback metadata.
- [ ] AC8 — Run the handoff examples as small reproducible fixtures. Hot Cross Buns C/G7, Three Blind Mice equivalent triplet and 6/8 pulses, Happy Birthday pickup and F/C, Saints Fm6 C/G F/G, Danny Boy mid-bar B diminished, Für Elise authored LH. Include disabled-mode parity, external clock, print and fresh consumer type checks. Document which evidence uses synthetic excerpts.

- [ ] AC9 — Pass R1–R4 of [Part Roles v1](0034-part-roles.md) in both role-only and combined accompaniment use where applicable.

## Open questions

None for the approved musical direction. The extension contract above is approved. Any further public interface or dependency change requires human approval before merge under AGENTS §5a. Do not assume an unverified six-string card is approved.
