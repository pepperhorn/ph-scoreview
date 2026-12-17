# 0034 — Part Roles v1

**Approved direction** · Proposed wire and API contract for independent review · [Timed harmony](0034-timed-harmony.md) · [Implementation plan](../plans/0034-timed-harmony.md)

## Problem and scope

A visible staff, a sounding voice and a mixer row are different choices. A teacher may want to print only a student's left hand while the reader plays the ensemble. First Songs needs the same separation for generated backing. Resolve both with one model. No catalogue, new saved-file schema, notation editor or MusicXML exporter.

## Opt-in and portable input

Role processing is off unless the host opts in. An omitted or disabled role option ignores all embedded data and suffixes, including label cleanup. With roles alone, never generate accompaniment. A generation request uses the same resolver and must enable role processing. Untagged, unbound files keep existing behaviour unless an explicit practice selection changes it.

Proposed host input (illustrative names) with a source part, staff override and generated target:

```json
{
  "version": 1,
  "parts": {
    "P1": {"role":"melody","staves":{"2":{"role":"accompaniment","function":"chords"}}},
    "P2": {"role":"guide","gain":60},
    "P3": {"role":"reference"}
  },
  "generated": {"bass":{"role":"accompaniment","function":"bass","gain":75}}
}
```

Prefer one [MusicXML miscellaneous-field](https://www.w3.org/2021/06/musicxml40/musicxml-reference/elements/miscellaneous-field/) per [score-part](https://www.w3.org/2021/06/musicxml40/musicxml-reference/elements/score-part/) under part-list. Use this exact case-sensitive field name. The owning score-part supplies the key in parts. The JSON text is version plus that single part's fields, using the same rule validator and staff map. Host-only generated options cannot be supplied by a file.

```xml
<score-part id="P1">
  <identification>
    <miscellaneous>
      <miscellaneous-field name="pepperscore.partRoles">{"version":1,"role":"melody","staves":{"2":{"role":"accompaniment","function":"chords"}}}</miscellaneous-field>
    </miscellaneous>
  </identification>
  <part-name>Piano</part-name>
</score-part>
```

Merge into the existing identification and miscellaneous containers in schema order. Identification precedes part-name. Encode JSON as UTF-8 XML character data, XML-escape ampersands and angle brackets once, decode XML once before JSON parsing. Preserve other fields. MusicXML validates the carrier, PepperScore validates the payload. Editors may discard custom fields, change IDs, split parts or rename labels. Verify bindings after round trips and use host overrides or suffixes when metadata is lost. Never rewrite the original bytes. A [group](https://www.w3.org/2021/06/musicxml40/musicxml-reference/elements/group/) value of sound describes a part version. [staff-details](https://www.w3.org/2021/06/musicxml40/musicxml-reference/elements/staff-details/) print-object is a notation hint. Neither assigns roles, changes mixer state, authorises generation or alters legacy import.

## Identity and resolution

Match score-part/@id to part/@id exactly, then its positive one-based staff number (default 1). Build the mapping during import, before filtering or cleaning names. For P1 use actual onReady staff IDs P1-1 and P1-2 for staff-specific options such as TAB. A-B maps to A-B-1. Never split arbitrary IDs to infer a parent or confuse the one-based onReady sourcePart ordinal with a source ID. Expose the validated correspondence to the opt-in host. Synthetic fallback IDs, dropped placeholders and tabOf mirrors cannot be role targets. Names, order and translated labels never identify tracks. Scope keys to arrangement and revision, using disjoint tagged identities for authored (source ID, staff number) and generated (function) tracks. Preserve gain and mute by key across redraws. Clear stale bindings on document change.

For each staff, resolve explicit fields in descending order: host staff, host part, embedded staff, embedded part, recognised marker, then defaults for the winning role. Preserve explicit false and zero. A role change alone recomputes defaults. Lower explicit fields remain unless overridden, subject to safety constraints. A function applies only to a sounding musical role, never to a reference. Parse one whitespace-delimited final [ACC], [REF] or [GUIDE] token after trimming, ASCII case-insensitive. Ignore unknown and interior tokens. Remove a valid suffix from opt-in display labels before adding staff suffixes, including onReady, engraving, mixer, accessibility and PDF. Use the source ID for an otherwise empty label. Conflicting/repeated suffixes are invalid. No instrument-name guessing.

| Bound role | Visible | Audible | Mixer | Print | Initially muted |
|---|---|---|---|---|---|
| melody | yes | yes | yes | yes | no |
| accompaniment / [ACC] | no | yes | yes | no | no |
| reference / [REF] | yes | no | no | yes | yes |
| guide / [GUIDE] | no | yes | yes | no | yes |

Audible means eligible for audio. Effective sound requires eligibility, mute off and gain above zero. A guide can be unmuted. A reference is always silent and mixer-free while bound as reference. Reject conflicting overrides. Generated audio has no staff to display or print. An arranged projection uses the same sound owner. For other bound staves, visible, audible, mixer, print and mute are independent booleans. Gain is finite 0–100, default 100. Mixer exclusion never mutes. Print selection uses its own layout without changing screen, transport or mixer. Keep hidden tracks out of cursor targets and ordinary staff controls. Unbound staves retain legacy hide-and-mute. If no staff is selected show an empty view or no-print diagnostic without revealing hidden parts.

## Validation and sound ownership

- Allow only the illustrated v1 envelope keys, the five booleans, gain, role, function and one level of staves on parts. Require version 1, object maps, canonical positive decimal staff keys, exact enums and strict types. Functions are melody, chords, bass, percussion and other. A generated entry is keyed by chords or bass and must agree with that function and accompaniment role. No nested staves, duplicate JSON keys, duplicate metadata fields or duplicate IDs. Resolve via own keys in maps. Never evaluate input.
- Return structured diagnostics with origin, target and reason. Ignore an invalid envelope as a unit, quarantine invalid target rules and preserve unrelated valid bindings. For an unsafe target preserve legacy authored behaviour, honour unambiguous silence restrictions, never infer a replacement from its name and suppress automatic generation wherever ownership is uncertain. Missing targets and conflicting practice selections cannot silently select a different staff. Do not revive a reference via fallback. No exceptions escaping to the reader.
- Deduplicate mirrored TAB before allocation. Keep every distinct authored rhythm and track, including two players explicitly playing the same function. Reserve functions before applying visibility, gain, mute or practice changes. Generate at most one missing chords track and one missing bass track when explicitly requested. Muting an owner never causes regeneration. Percussion never counts as chords. Generic [ACC] leaves function unknown and blocks both generated functions until the host or metadata classifies it. Also suppress generation when other unclassified sounding parts could duplicate backing. A declared melody source or explicitly classified other/percussion is not ambiguous. Authored piano remains opt-in for generation. Keep authored and generated references from duplicating each other.
- Practice selection validates a nonempty set of source parts or individual staves, expanded to unique eligible targets. As an explicit host view preset, show and print the selected student music, hide and exclude other ensemble staves from print, and keep their eligible voices independently mixable. Preserve reference visibility and guide silence defaults unless explicitly overridden. For a student-only practice print omit references unless requested. Explicit host field overrides win over preset defaults. Never override explicit sound restrictions. Exiting practice restores prior view and print choices without losing mix. Changing selection never reattacks a sounding voice. Native and external clocks consume the same resolved tracks, timing and mix updates. External mode never schedules native audio.

## Acceptance

- [ ] R1 — Validate the XML example in a complete MusicXML 4.0 file against the [4.0 XSD](https://github.com/w3c/musicxml/blob/v4.0/schema/musicxml.xsd), reject reversed identification order, independently reject bad JSON and prove retained metadata after lossless XML round trip. Simulate dropped metadata and renamed parts. Test worker and direct import, partwise and supported timewise conversion, MXL and unrelated metadata.
- [ ] R2 — Marker-only Piano, Acoustic Bass, Drums, Guitar, Teacher and Chord Reference, same-name and hyphenated IDs, precedence including false and zero, split grand staff and missing, duplicate, conflicting, stale and unknown inputs. Assert clean labels and original source unchanged. Test disabled, untagged, sound group and staff-details alone against legacy output.
- [ ] R3 — Assert distinct mixer rows for multiple accompaniments, guide unmute, silent reference, per-staff gain, mixer-free audible and printable hidden staff, visible unprinted staff and independent screen/PDF output. No mirrored attacks. Generic ACC suppresses ambiguous generation with diagnostics. Explicit chords permits only missing bass. Two authored chord parts remain distinct. Muting either never adds a replacement.
- [ ] R4 — Enter left-hand practice, switch student, seek, print and exit during playback. Verify exact staff and mixer membership, guide/reference defaults, melody cursor, retained mix, host event identity and no duplicate attacks under either clock.

## Open decisions

Human review of public names, wire format and safety defaults before T3 merge. No separate database or consumer changes.
