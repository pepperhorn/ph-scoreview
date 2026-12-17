# First Songs, PepperScore and Chordee

Proposed integration for review, 17 December 2026. API names below are proposals.

## Musical contract

Keep the melody and timed harmony as the editorial source. Export explicit piano and guitar parts only when the written music changes. A guitar score is a two-player practice arrangement. One player reads the melody and the other reads the same chord shapes they practise on their own cards. A combined solo fingerstyle arrangement would require separate editorial work.

| Track | Default sound | Default visibility |
| --- | --- | --- |
| Melody | On | Visible in the selected notation or TAB |
| Chords | On, held piano or guitar | Hidden in melody view, visible as LH or guitar accompaniment in the arranged view |
| Bass | On, acoustic bass | Hidden, with its own mixer row |

Use only one sounding chords track. If the arrangement supplies a matching part, use it. Never double existing authored accompaniments, or play TAB in addition to its matching notes. Skip automatic backing for authored piano editions unless explicitly requested. Keep all backing optional for other PepperScore consumers.

Prefer root-position triads and four-note sevenths in piano range. Retain other written qualities, including sixths and suspensions. For F/C voice C below F and A. For F/G retain G as a separate bass even though it is outside the F triad. Default bass is the slash note when present and the root otherwise.

For guitar use the chosen Chordl frame's pitches, strings and frets. A top-three shape can have only three pitches and can be inverted. The library's F/C on G–B–E is 2–1–1, sounding A–C–F. Play C below it on the bass track and keep the F/C label. If bass is muted, leave the frame intact. When a requested shape is unavailable, preserve the chord label, flag the gap for review and never imply that an unrelated shape is an exact match.

## Frame display

Use Chordee's Off, Strip, Above chords and Both modes. The strip lists unique shapes in first-use order. Place small frames above the actual chord changes and reserve space during layout, including print. Support a compact strip on narrow screens. Retain text labels and accessible descriptions. Show the same shape in the frame, the accompaniment TAB and the audio. A change of visibility alone must never revoice the chord.

Resolve a per-occurrence override, then a song default, then the approved card shape. Use the original chord spelling and slash bass. Store a stable card reference with the resolved base fret, frets, fingerings and tuning. Pin the chord library version. Distinguish the guitar-top3 face from the six-string beginner selection. Check the actual introductory index mapping before treating a default six-string lookup as an approved beginner frame. Treat a transposed key or changed capo as a new shape lookup.

## Playback and integration

PepperScore main at 5a9c34f filters playback and the timeline by visible parts in packages/pepperscore/src/components/PepperScore.tsx. Add opt-in audio-only mixer tracks with independent gain and mute. Keep the existing hide-and-mute behaviour for normal score parts. Exclude backing from engraving, staff controls, cursor targets, automatic harmony inference and PDF. Keep it in the mixer. Moving between hidden and visible accompaniment must preserve mix settings and avoid a second attack.

Build a single event list from authored harmony positions. Use score time through pickups, tuplets, offsets, repeats, rests and changes of tempo. Start on the first marked harmony, hold across empty bars and identical symbols, release at a new chord, explicit silence or the end. At a seek, recover the active harmony for the remaining duration. Stop old sounds on pause, stop, reload or a change of key. Chordee's fixed audition lengths do not set score durations.

First Songs uses an external audio clock in player.js. Prefer native PepperScore playback for the integrated version once expression, rests and follow have passed regression tests. If retaining the external clock, feed host audio with mixer changes explicitly. BeCreative's ScoreEmbed should expose these options through its existing settings path and preserve per-arrangement preferences.

## Preventing drift

Generate the score, frame data and backing from the same revision. Track source, generator, card index and override hashes in a manifest. Use stable song and edition IDs plus a harmony event identifier for overrides. Reject stale overrides after a chord edit. Regenerate in CI and compare melody notes, expression, bar lengths, harmony events and derived pitches. Publish related assets together. Record the revision, edition, arrangement and frame selection with reviewer feedback.

## Test cases

- Hot Cross Buns tests root-position C and a G7 top-three shape with a separate bass.
- Three Blind Mice tests equivalent pulses in the 4/4 triplet and 6/8 editions.
- Happy Birthday tests silent pickup and F/C. When the Saints tests Fm6, C/G and F/G.
- Danny Boy tests mid-bar changes and B diminished. Für Elise tests that an authored LH is preserved.
- Check that muting bass, chords or melody affects only that track. Check seek into a held chord, looping, speed changes, transposition, print layout, and the absence of duplicate attacks in notation plus TAB.

## Reference implementations

- Chordee cc01080, src/lib/guitarFrames.ts, src/components/chord-chart/InlineGuitarFrames.tsx, src/lib/plugins/playback/audio-engine.ts and docs/specs/0037-inline-guitar-frames.md.
- BeCreative 9f8f3c3, src/components/blocks/ChordGraphic.tsx and src/components/score/ScoreEmbed.tsx.
- Chordl, packages/chordl-cards/src/faces.ts and packages/chordl-guitar/src/top3Generated.ts.

## Ordered series and saved songs

CRF Admin c1c53bd, spec 0166, already links series to Song through series_Song. Import the approved First Songs order once using an explicit crosswalk from immutable First Songs IDs to Song UUIDs. Reconcile duplicates before creating anything. Set ordered on the series and use series_Song.sort for the sequence. After import CRF Staff owns the published order. Review exports are proposals for an editor. A reorder never changes the song ID or a member's saved item.

Each student owns their saved songs in **My Toolkit**, alongside chords, scales and grooves. Reuse the WWWO song action from BeCreative’s BlockWwwo.astro and SongToolkitButton on the series and reader pages. Use the existing member_song_collection key (member, Song UUID), permissions and progress workflow. In a member context pass the authorised memberId. In a family context use the existing member picker. Keep one toolkit entry across series, instruments, editions and score revisions. Preserve levels, notes and content access checks. No new favourites collection is needed.

Verify that two students in one family can independently add the same song. Changing one student's view or removing their song must leave the other student's entry untouched. Opening a saved song through a second series must preserve the student's existing progress.

Use one canonical concert-pitch edition with stable identity and timed harmonies. Resolve the view from the selected instrument, range level, edition, notation/TAB preference, chord display and frame choice. Prefer an explicit selection over the member's usual instrument and offer a picker to multi-instrument students. Store preferences separately from song membership and learning progress. Preserve series context for previous/next. Link to a standalone song from saved items without relying on a specific series position.

## Twelve instrument profiles

Map CRF instrument IDs explicitly. Names and search aliases are editable. Use PepperScore's sounding ranges and written transpositions, with separate instructional register limits for LH piano and constraints from approved fretted shapes.

| CRF instrument | PepperScore ID or proposed mapping | Default view |
| --- | --- | --- |
| Piano | piano | Treble melody and bass LH |
| Guitar | guitar | Treble melody, chord frames or chord TAB, optional melody TAB |
| Bass guitar | bassguitar | Bass clef, optional TAB, in-range chord reference |
| Ukulele | Dedicated profile needed, existing ukulele TAB support | Treble or TAB with ukulele frames, account for re-entrant strings |
| Violin | violin | Treble and optional finger TAB |
| Cello | cello | Bass and optional finger TAB |
| Flute | flute | Concert treble |
| Clarinet | clarinet | B-flat treble |
| Alto sax | alto-saxophone | E-flat treble |
| Tenor sax | tenor-saxophone | B-flat treble, octave accounted for |
| Trumpet | trumpet | B-flat treble |
| Trombone | trombone | Concert bass |

Fit the melody by phrase. For harmonic reference, enumerate closed root-position voicings across every feasible octave before trying inversions. Use the nearest comfortable register and minimise jumps among equally ranked choices. Preserve chord quality, spelling and any specified bass. If a written bass conflicts with the reference range, keep it sounding on the separate bass track. Explicitly flag impossible shapes for review. Apply transposition once to displayed notes, chord names and slash bass. Keep all players in the same sounding key.

For single-note instruments, show a second staff labelled **Chord reference** below the melody. Stack the in-range tones vertically at the chord onset, using the student's written pitch and clef. The student plays the melody. Sustain the harmony on the backing instrument until the next change. The reference staff adds no playback attacks. Hiding it leaves the backing audible, and muting the backing leaves the reference visible. Verify both behaviours and check that a held chord crossing a barline has no extra attack.

A concrete test for beginner trumpet is concert F7. In the current G3–C5 sounding range neither F3 nor F4 permits a complete root-position stack. A3–C4–E♭4–F4 fits. Show B3–D4–F4–G4 with written G7 and retain sounding F in the backing bass. Changing the reference inversion alone never rewrites the authored harmony as a slash chord.

---

## Receiver ack

- **Type** human dispatch from First Songs, 2026-12-17, acknowledged by PepperScore lead. The text above is the supplied copy from 50songs. Product and musical decisions are confirmed. API names remain proposals.
- **Ledger** 0034 · [Native spec](../specs/0034-timed-harmony.md) · [Plan and ownership](../plans/0034-timed-harmony.md)
- **Base** main 5a9c34fb6406ec30ec59e9a419afad77176d9810 · first branch `orch/0034-t1-held-harmony`, T3 worktree, port 5541.
- **Goal and scope** One timed source for held backing, silent student reference and Chordl shapes. Only PepperScore owns implementation here. My Toolkit, member permissions, series order, CRF ID crosswalk, song assets, feedback and preferences stay with consumers. No publication or deployment.
- **Acceptance and verification** AC1–AC8 and task commands below the linked plan headings. Prove independent sound and visibility first. For TAB overrides use actual staff IDs from onReady (for example P1-1 and P2-1). Chordee source is PepperHorn-Group/chordee.
- **Open questions** None on musical intent. Require evidence of the introductory card mapping before approving a beginner shape. No new dependency assumed.

## Engraver workflow clarification

Use trailing name flags for routine Sibelius and MuseScore authoring. PepperScore resolves them at intake when enabled. No manual XML edits required. Verify the exported part-name, since the editor's part title and long instrument label can differ. A flag applies to the entire MusicXML part. Use the [Part Roles](../specs/0034-part-roles.md) structured metadata or host overrides for individual staves of one grand staff and explicit functions. Keep host > metadata > marker precedence. This clarifies the authoring path without changing the reviewed contract.

## Required checks for the T8 and T3 dispatch handoffs

The second independent review approved the [Part Roles contract](../specs/0034-part-roles.md). Carry these checks into the named tasks when their dependencies land. T1 stays on its original private proof.

### T8 — resolver

- Start an unbound practice track at saved gain 100. Set it to 30 during practice and exit. Expect 30 for the active role session and 100 in storage and after disabling roles. Session edits outrank the saved baseline until the overlay ends.
- Classify potential duplicates by eligibility before applying visibility, gain or mute. Hide, mute and zero an unclassified backing part in turn. None may start generated backing. An explicitly assigned authored function remains reserved even when ineligible.

### T3 — reader and persistence

- In full chrome seed a saved choir record using Soprano [ACC] and Bass Solo [ACC]. Exercise both a clean import and a saved record. Compare the entire saved parts object across enable, practice edits, exit, unload while enabled, disable and reload. Include instrument, gmSoundfont, switch, visible and volume. With no deliberate sound pick, expect the unchanged baseline after reload. Confirm clean-label inference while enabled even with a pre-existing record.
- Preserve raw imported instrument and soundfont as the persistence baseline. Treat a saved sound matching that baseline as unmodified when no explicit choice is recorded. Test a genuinely different saved sound and an explicit new pick separately. Preserve those choices without saving projected instruments. See PepperScore.tsx loadScore and file-state.ts buildFileState.
- Short-circuit empty screen and PDF projections before normal staff planning and rendering. Assert zero hidden-staff disclosure on both surfaces. Removing only the first-staff fallback can still engrave everything when the hidden list is empty. See render.ts planStaves and visibleParts fallback.

## T5 evidence — introductory card mapping

Read-only local comparison on 2026-12-17, using Chordcards 32de7b405d4d2e358264710f2b23c0f27a27302a, Chordl fb1c126921ad6946169d53c36d6a1e6906e63335 (cards 0.3.0, guitar 0.3.1) and OpenChords 3bde09e3143926ee7b9a13bfe0832785ea36993e. GBrain projects/chordcards provided context. This verifies the named print decks only. No product-wide default, separate First Songs index or live catalogue was assumed.

| Chordcards deck | Side | Face | Verified records |
|---|---|---|---|
| decks/beginner-20.json | front | guitar-top3 | 20/20 |
| decks/uke-guitar-beginner-20.json | back | guitar | 20/20 |
| decks/uke-guitar-beginner-20.json | front | ukulele | 20/20 |

Both decks list C, G, D, A, Em, Am, Dm, E, C7, G7, Bm, F, D7, E7, A7, Am7, Dm7, Em7, Fmaj7 and Gm in that order. The deck selects the face. The zero in the card key identifies a card realization. Never interpret it as a universal beginner index in a guitar chord database.

To reproduce in a read-only Chordcards checkout with its local Chordl dependencies, use Node with tsx. For each listed chord and face, use symbolId and cardShapes from src/openchords/convert.ts with the parsed CRF default theme. Match exactly one catalogue/voicing-ids.json entry by chordId and card:<slug>:<face>:0. Require published and preferredPrinted, and match its id@1 to the same slug and face at order 0 in catalogue/allow-list.json. Compare shapeHash and pitchHash from chordl-voicing against the computed realization. Run loadPublishedRecords from src/openchords/published.ts on those pins and the OpenChords checkout. All 60 distinct records passed including content checks. Recheck when any pin or input changes.

| Test vector | Pinned card | Absolute frets, string order | Sounding MIDI |
|---|---|---|---|
| C top three | v_3TQCZ99FH6CXPZ8WCPXER1QW92@1 | x x x 0 1 0 | 55 60 64 |
| G7 top three | v_03PBJS7ZH13A4TF2P6Z72BQ9T9@1 | x x x 0 0 1 | 55 59 65 |
| F top three | v_2SCG53BMS74T2S8DN1M9TTG8R1@1 | x x x 2 1 1 | 57 60 65 |
| F six strings | v_01AY23YE9E0RY5S86W9GH7RMNG@1 | 1 3 3 2 1 1 | 41 48 53 57 60 65 |
| C re-entrant ukulele | v_5S72GWFEEZEAYJ66AM244DDZBV@1 | 0 0 0 3 | 67 60 64 72 |

Chordl cards requestFor with guitar-top3 rejected F/C, F/G, Fm6 and Bdim in this probe. For the specifically approved F/C example bind the F top-three card explicitly, preserve F/C and sound C separately. Keep this distinction in provenance. Never infer general permission to discard slash bass or quality. For other unsupported cases require an approved mapping or surface a gap. Preserve re-entrant string order even when MIDI pitches descend. T5 must use self-contained fixture records with full tuning, base fret, fingers, barres and hashes.
