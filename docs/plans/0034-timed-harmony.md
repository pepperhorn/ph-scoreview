# Plan 0034 — Timed harmony, backing and chord references

- [Spec](../specs/0034-timed-harmony.md) · [Intake and profile matrix](../handoffs/2026-12-17-0034-first-songs--firstsongs-to-lead.md)
- **Base** main @ 5a9c34fb6406ec30ec59e9a419afad77176d9810
- **Verification (whole item)** `npm run check && npm run build && npm run test:manifest && npm run test:validation`. Run on each candidate after npm ci and Chromium setup. Include focused checks below, independent review and green CI before merge.

## Approach

[Part Roles v1](../specs/0034-part-roles.md) governs AC9. T1 and T2 remain the approved private proof and timing work. Their generated chord and bass keys are internal, mapped to tagged generated identities by T8. Neither exposes a competing role API. Only T8 onward consumes role metadata.

In packages/pepperscore/src (S), lib/notation/musicxml-source.ts:425–427,485 currently indexes symbols by note onset. Return a separate harmony result alongside playback, including explicit silence. Forward it in bounded messages through import.worker.ts and import-protocol.ts into import.ts before completion. Retain it by score identity across deferred timeline loading and exercise both worker and direct reads. Keep Score and the frozen parser oracle unchanged. Preserve existing symbol behaviour. Use lib/playback/fraction.ts and roadmap.ts for exact written and unfolded positions. Each source event carries stable identity, revision, staff, rational position, rooted quality, alterations, spelling and bass. Map each performance visit to its source. Keep separate authored changes for labels and overrides even when identical adjacent sound spans coalesce. Split on resolved pitch change or silence. Compute seconds via existing tempo mapping.

PepperScore.tsx:513–576,1503,1989 derives play parts and timeline from visible score and draws mixer rows from reader parts. Keep those defaults. Project backing into a separate transport input with stable track IDs. Project a display-only staff before engraving, outside the source and cursor timeline. Do not feed synthetic staves back through import, inference or staff discovery. Bind matching authored parts once and deduplicate TAB. External clock gets data and mix callbacks only. Gate async work by score/key generation. Separate visible layout invalidation from audio invalidation.

Reuse 0013 TAB, instrument switching, spelling and phrase range fitting. Check 0031 overlap on parser, timeline and reader before each task, never take its uncommitted edits. Keep 0032 follow and 0033 release metadata intact. No open PR at intake. References checked locally include PepperHorn-Group/chordee cc01080 (strip/inline and audition behaviour), BeCreative 9f8f3c3 and Chordl fb1c126 (cards 0.3.0 and guitar 0.3.1). faces.ts:171,202 uses distinct guitarPositionFor and top3ShapeFor. Neither proves the introductory crosswalk. Consume versioned resolved records, with reference-derived test vectors and provenance. No dependency, infrastructure or consumer changes.

## Verification risks

T1 decides whether a silent staff can survive the real rendering path without doubling sound or moving the cursor. Stop expansion if the test fails. Until T3, provide options via an internal React context in S/lib/harmony with disabled default. Only the tracked harness wraps the real source reader in its provider. No new public props, exports, globals or test flag. For T1 and T2 compare the built public entry declarations and reachable reader prop types against a clean base build. Run test:api as well. T1 wires test:harmony into test:validation so the real worker, browser and audio proof runs on each subsequent Chromium CI job. All validation files below live under repository-root validation/, never ignored tests/ or examples/. Prove each consequential check on a deliberately broken fixture and on the candidate, with command, SHA, observed failure and success in the return handoff. No committed fault injection. Each owner must pass their integrated check before their own merge.

## Tasks

All tasks are high risk, sequential. Each owns its two task handoffs in addition to listed paths. Paths beginning S/ use the abbreviation above. Fixture code includes local synthetic MusicXML and deterministic browser probes. Use a shared validation/harmony.mjs entry point from T1 onward. No editing other repos.

### T1 — Held backing and a silent reference in a real reader

- **Depends on** none after plan approval · **Kind** arch · **Risk** high
- **Owns** S/lib/harmony/**, S/lib/notation/**, S/lib/playback/**, S/lib/{score,import,import.worker,import-protocol,render,sounds,sound-players,fluid-player,audio-engine,verovio-runtime,verovio.worker,verovio-protocol}.ts, S/components/PepperScore.tsx, validation/harmony*, root package.json (add test:harmony to test:validation only)
- **Acceptance** AC1 end to end for concert treble, synthetic pickup, offset, C and G7, explicit silence. Prove opt-in via internal test entry using the production parser, renderer, transport and real audio graph. No public export or production test switch. Stable chord/bass roles, one silent stacked staff, unchanged melody cursor. For generated long holds only, sustain an attack-free portion of the sample with a smooth loop seam and short gain release. No repeated attack, changes to authored notes or changes to normal one-shot playback. Use the tracked complete FluidR3 piano and acoustic bass packs locally in CI.
- **Verify** `npm run test:harmony && npm run test:parser-diff && npm run test:api && npm run test:audio && npm run test:clock-embed && npm run test:playback-follow`. Require a real MusicXML worker import matching direct harmony positions, public declaration comparison and measured output. With melody muted and each role isolated at fixed gain, compare late RMS at 7–7.8 seconds of an eight-second C hold against the silent floor and early RMS (above −60 dBFS and within 40 dB of early RMS). Check silence below −80 dBFS 150 ms after release and inspect waveform for seam clicks. Also inspect attack count per role, simultaneous onset and rendered stack bounds, toggle stack mid-hold, mute both and observe silence after release. Deliberately route reference into playback or drop hidden backing to demonstrate failure. Require both results.

### T2 — Complete timing, voicing and transport lifecycle

- **Depends on** T1 · **Kind** impl · **Risk** high
- **Owns** T1 source and validation paths plus S/lib/{sf2-player,spelling,transpose}.ts
- **Acceptance** AC2, piano portion of AC5, timing fixtures of AC8. Expand pickup, offset, divisions, repeats/endings, ties across bars, exact mid-bar rests and tempo map. Seek restores each role once, written repeats and backward host seeks release the previous visit, old asynchronous loads cannot revive stopped voices. Load optional backing voices independently. Report a failed backing load and preserve melody plus surviving roles. Unsupported qualities diagnose rather than simplify.
- **Verify** `npm run test:harmony && npm run test:api && npm run test:clock && npm run test:audio && npm run test:transpose`. Repeat the declaration comparison. Fail one backing load, assert audible melody and no stale recovery. Compare equivalent pulse times, seek across tempo and repeat changes, stop while loading and assert no stale output. Negative control disables cancellation.

### T8 — Part Roles v1 import and resolution foundation

- **Depends on** T2 · **Kind** arch · **Risk** high. Inserted before T3 to preserve existing task IDs.
- **Owns** T2 source and validation paths plus S/lib/part-roles/** and validation/fixtures/harmony/**. No package entry exports or frozen oracle changes.
- **Acceptance** AC9 R1–R2 and pure ownership, precedence and cursor cases from R3–R4. Detect duplicate object keys in the raw embedded JSON before ordinary parsing loses them, comparing decoded names within each object without a new dependency. Validate supplied host objects by own keys. Implement a single typed, version-checked rule decoder for host input, per-score-part JSON and generated bindings. Keep raw labels and metadata alongside worker results without changing legacy Score. Resolve source ID and staff via actual import mapping. Normalise markers, layer overrides, validate targets and deduplicate mirrors before deriving display, audio, print, mixer and cursor sets. Diagnostics and suppression must survive worker transfer. Test resolver privately before T3 supplies public options.
- **Verify** npm run test:harmony && npm run test:parser-diff && npm run test:api && npm run test:clock. Include same raw fixture in direct and worker paths, MXL, split staves, metadata loss, ambiguous ownership, muted guide with no function, ineligible authored owner, invalid host over valid metadata, duplicate keys, choir inference, unsupported formats, empty cursor targets, student LH priority and false/zero overrides. Compare base declarations. Offline XML check with locally resolved MusicXML 4.0 XSD and xmllint --nonet for both orders, record evidence before merge. Keep CI payload tests independent of network. Negative control swaps precedence and must fail the split-staff assertion.

### T3 — Reader options, mixer, ensemble practice and host clock

- **Depends on** T8 · **Kind** arch · **Risk** high
- **Owns** T8 source and validation paths plus S/components/PdfOverlay.tsx, S/lib/pdf/**, S/lib/{clock,instrument-switch-state}.ts, S/{index,audio}.ts, S/styles.css, S/lib/{prefs,part-controls,skin}.ts, validation/api.mjs, S/components/DrawerControls.tsx, packages/pepperscore/README.md
- **Acceptance** AC3 and AC9 R1–R4 integrated. Use the T8 resolver once for role-only and combined use. Apply clean labels to all surfaces, select print staves independently through PDF capture and expose validated identity mapping. Keep ensemble mix and current notes through practice transitions, report diagnostics to hosts. Present one full contract including role precedence, practice, all fields, shapes, frames, ukulele range and LH limits for human approval before merge. Keep live state separate from hiddenIds and trackVolumes in the persistence effect and unload path. Restore legacy settings on disable without changing file-state or its schema. Derive cursor targets independently of audio. Bypass reader and render first-staff fallbacks on empty projections. Include the twelve accompaniment profile IDs, including ukulele, in the T3 contract. Present proposed public types and normal/disabled compatibility evidence for human API approval. Use explicit bindings and suppress duplicate authored or ambiguous tracks. Exercise real minimal and full reader, host changes of key and edition, hidden-to-arranged transitions, clamped gains, independent mute and external callback delivery. Preserve authored LH when automatic backing is skipped.
- **Verify** `node validation/harmony.mjs && npm run test:api && npm run test:clock-contract && npm run test:clock-embed && npm run test:playback-follow`. Also run npm run test:pdf and npm run test:harmony. Inspect print output for hidden printable and visible nonprinting staves and verify both clocks through R4 including LH cursor and silent references. Exercise empty and reference-only projections, full-chrome saved record → roles → live edits → practice → disable → reload and the enabled unload case. Compare persisted visibility and volume before and after. Negative controls count an extra TAB attack and demonstrate a print selection leak. Verify no native attack under external clock and stable gains after redraw.

### T4 — Twelve profiles and written references

- **Depends on** T3 · **Kind** impl · **Risk** high
- **Owns** T3 source and validation paths plus S/instruments.ts, S/lib/{instrument*,range-fit*,tab/**,prefs.ts}, S/components/InstrumentChooser.tsx, CHANGELOG entry in packages/pepperscore/CHANGELOG.md. Excludes the four files reserved for 0036 below.
- **Contract** Implement only the T4 part of the approved [extension contract](../specs/0034-timed-harmony.md#accompaniment-extension-contract): export `AccompanimentProfile`, add `accompaniment.profile` and `accompaniment.rangeLevel`. Use its range table and octave-span limit verbatim. Omitted profile must equal T3 output. No shape, chord-voice or frame fields yet.
- **Acceptance** AC4 plus slash/LH tests of AC5. Implement ukulele as a dedicated accompaniment profile with re-entrant tuning and treble projection, without adding a GM voice or widening InstrumentId, SwitchInstrumentId, editor choices or saved-file enums. Use AC4 ranking verbatim. Do not clamp approved chord shapes to the student melody range. Test all twelve rows against independent expected written values, range and clefs, phrase fitting and transposition once. Keep reference independent of sounding piano. Validate bass conflicts and diagnostics. Host supplies the CRF mapping, no guessed IDs. Cover both bounds of every level for ukulele and piano LH, a piano LH stack wider than an octave (flagged, label and backing unchanged), an authored LH outside the limits (unchanged), level fallback (explicit, reader, intermediate) and an unknown profile.
- **Verify** `npm run test:harmony && npm run test:api && npm run test:manifest && npm run test:instrument-switch && npm run test:tab && npm run test:transpose`. Negative control picks an inversion despite a feasible root octave. Assert trumpet F7, change key and return, verify bass and label. A second negative control raises the beginner piano LH ceiling and must fail the bounds assertion. Compare public declarations with main at dispatch: the only differences are the three T4 additions, and all earlier exports stay assignable.

### T5 — Pinned shapes, overrides and accompaniment TAB

- **Depends on** T4 · **Kind** impl · **Risk** high
- **Owns** T4 source and validation paths plus validation/fixtures/harmony/**
- **Acceptance** AC5, AC7. Check approved card index and version, store fixture provenance and revision hashes. Where introductory entry cannot be verified, flag unresolved and record missing input. Never approve by default lookup. Resolve once per change, drive frets and pitches from tuning plus actual string assignments, retain slash bass, invalidate overrides on edit. Provide deterministic fixture regeneration and comparison, no external checkout required to test.
- **Verify** `node validation/harmony.mjs && npm run test:tab && npm run test:tab-bake`. Compare F/C 2–1–1 against played pitches, muted bass and exact TAB. Corrupt a chord hash and require rejection. Cover key/capo invalidation and re-entrant tuning.

### T6 — Frames, pagination and print

- **Depends on** T5 · **Kind** ui · **Risk** high
- **Owns** T5 source and validation paths plus S/components/*Frame*, S/components/PdfOverlay.tsx, S/lib/{pdf/**,paging.ts,stave-scale.ts}
- **Acceptance** AC6. Render unique strip and inline frames from T5 shapes. Measure before line layout and pagination. Verify accessible fallback, readable labels, no overlay collisions or clipping, no new attacks while switching modes.
- **Verify** `node validation/harmony.mjs && npm run test:layout && npm run test:pdf`. Check 390×844 and 1280×820 and multi-page PDF. Negative control removes reserved height under a dense change.

### T7 — Consumer contract and regression gate

- **Depends on** T6 · **Kind** impl · **Risk** high
- **Owns** validation/harmony*, validation/fixtures/harmony/**, packages/pepperscore/README.md
- **Acceptance** AC1–AC9 together. Put the packed typed host test under validation/harmony* including role-only and combined settings. Confirm the T1 test:validation integration runs all accumulated harmony fixtures. Run all six named examples, twelve profiles, disabled legacy path, packed typed host, hidden/visible transitions, external clock, TAB plus notation and print. Document actual onReady IDs, failure diagnostics and per-arrangement host responsibilities. Any production gap returns to its owner.
- **Verify** whole item plus `npm run test:pack && npm run test:pdf:firefox && npm run test:pdf:webkit`. Deliberately drift one derived fixture and show regeneration check fails, then pass clean. Report device and consumer checks separately.

## Merge order

T1 → T2 → T8 → T3 → T4 → T5 → T6 → T7. Independent cross-vendor plan approval precedes dispatch. Each code PR needs a fresh independent review, green checks and human merge authority under §5a when outside small auto-merge limits. No npm publication or deployment.

T5 and T6 repeat the public declaration comparison. Each may add only its own fields from the approved extension contract. T6 rechecks R3–R4 print projections with frames. T7 reruns the complete R1–R4 suite.

## Risks

0034 lands first. Preserve the separate uncommitted 0031 worktree. Its owner must later port expression changes onto updated main, excluding stale follow edits, and rerun both suites. Revisit this order if another overlapping PR appears. A missing card crosswalk limits exact beginner coverage only. A new dependency or changed public contract returns to the human. Keep consumer data, song assets and release operations outside this plan.

## Temporary ownership during [0036](0036-component-load.md)

The existing landing priority over 0031 applies to that parked item. Keep T2's issued handoff unchanged. After its corrections return and the lead confirms #103 leaves these paths untouched, reserve packages/pepperscore/src/lib/{verovio-runtime,verovio.worker,verovio-protocol,render}.ts and adjacent tests exclusively for 0036 T2 through T3 disposition. This overrides inherited ownership for later 0034 tasks. Record opening and release in the ledger. If T2 actually needs a reserved file, finish its review before opening the window. While open, defer overlapping 0034 edits. After release, the later landing branch rebases onto integrated main and repeats harmony, layout, lifecycle, performance regression and full verification with fresh review. No change to music or role contracts.
