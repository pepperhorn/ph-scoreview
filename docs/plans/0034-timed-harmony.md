# Plan 0034 — Timed harmony, backing and chord references

- [Spec](../specs/0034-timed-harmony.md) · [Intake and profile matrix](../handoffs/2026-12-17-0034-first-songs--firstsongs-to-lead.md)
- **Base** main @ 5a9c34fb6406ec30ec59e9a419afad77176d9810
- **Verification (whole item)** `npm run check && npm run build && npm run test:manifest && npm run test:validation`. Run on each candidate after npm ci and Chromium setup. Include focused checks below, independent review and green CI before merge.

## Approach

In packages/pepperscore/src (S), lib/notation/musicxml-source.ts:425–427,485 currently indexes symbols by note onset. Capture authored positions separately including explicit silence. Preserve existing symbol behaviour. Use lib/playback/fraction.ts and roadmap.ts for exact written and unfolded positions. Each source event carries stable identity, revision, staff, rational position, rooted quality, alterations, spelling and bass. Map each performance visit to its source. Keep separate authored changes for labels and overrides even when identical adjacent sound spans coalesce. Split on resolved pitch change or silence. Compute seconds via existing tempo mapping.

PepperScore.tsx:513–576,1503,1989 derives play parts and timeline from visible score and draws mixer rows from reader parts. Keep those defaults. Project backing into a separate transport input with stable role IDs. Project a display-only staff before engraving, outside the source and cursor timeline. Do not feed synthetic staves back through import, inference or staff discovery. Bind matching authored parts once and deduplicate TAB. External clock gets data and mix callbacks only. Gate async work by score/key generation. Separate visible layout invalidation from audio invalidation.

Reuse 0013 TAB, instrument switching, spelling and phrase range fitting. Check 0031 overlap on parser, timeline and reader before each task, never take its uncommitted edits. Keep 0032 follow and 0033 release metadata intact. No open PR at intake. References checked locally include PepperHorn-Group/chordee cc01080 (strip/inline and audition behaviour), BeCreative 9f8f3c3 and Chordl fb1c126 (cards 0.3.0 and guitar 0.3.1). faces.ts:171,202 uses distinct guitarPositionFor and top3ShapeFor. Neither proves the introductory crosswalk. Consume versioned resolved records, with reference-derived test vectors and provenance. No dependency, infrastructure or consumer changes.

## Verification risks

T1 decides whether a silent staff can survive the real rendering path without doubling sound or moving the cursor. Stop expansion if the test fails. Keep feature access internal to a tracked validation harness until T3. All validation files below live under repository-root validation/, never ignored tests/ or examples/. Prove each consequential check on a deliberately broken fixture and on the candidate, with command, SHA, observed failure and success in the return handoff. No committed fault injection. Each owner must pass their integrated check before their own merge.

## Tasks

All tasks are high risk, sequential. Each owns its two task handoffs in addition to listed paths. Paths beginning S/ use the abbreviation above. Fixture code includes local synthetic MusicXML and deterministic browser probes. Use a shared validation/harmony.mjs entry point from T1 onward. No editing other repos.

### T1 — Held backing and a silent reference in a real reader

- **Depends on** none after plan approval · **Kind** arch · **Risk** high
- **Owns** S/lib/harmony/**, S/lib/notation/**, S/lib/playback/**, S/lib/{score,import,render,sounds,sound-players,verovio-runtime,verovio.worker,verovio-protocol}.ts, S/components/PepperScore.tsx, validation/harmony*
- **Acceptance** AC1 end to end for concert treble, synthetic pickup, offset, C and G7, explicit silence. Prove opt-in via internal test entry using the production parser, renderer, transport and real audio graph. No public export or production test switch. Stable chord/bass roles, one silent stacked staff, unchanged melody cursor. No library-wide feature rollout yet.
- **Verify** `node validation/harmony.mjs && npm run test:audio && npm run test:clock-embed && npm run test:playback-follow`. Show hidden backing energy with melody isolated, inspect attack count per role, simultaneous onset and rendered stack bounds, toggle stack mid-hold, mute both and observe silence after release. Deliberately route reference into playback or drop hidden backing to demonstrate failure. Require both results.

### T2 — Complete timing, voicing and transport lifecycle

- **Depends on** T1 · **Kind** impl · **Risk** high
- **Owns** T1 source and validation paths plus S/lib/{audio,sf2-player,spelling,transpose}.ts
- **Acceptance** AC2, piano portion of AC5, timing fixtures of AC8. Expand pickup, offset, divisions, repeats/endings, ties across bars, exact mid-bar rests and tempo map. Seek restores each role once, loop releases previous visit, old asynchronous loads cannot revive stopped voices. Unsupported qualities diagnose rather than simplify.
- **Verify** `node validation/harmony.mjs && npm run test:clock && npm run test:audio && npm run test:transpose`. Compare equivalent pulse times, seek across tempo and repeat changes, stop while loading and assert no stale output. Negative control disables cancellation.

### T3 — Reader options, mixer, authored roles and host clock

- **Depends on** T2 · **Kind** arch · **Risk** high
- **Owns** T2 source and validation paths plus S/{index,audio}.ts, S/styles.css, S/lib/{prefs,file-state,part-controls,skin}.ts, S/components/DrawerControls.tsx, packages/pepperscore/README.md
- **Acceptance** AC3. Present proposed public types and normal/disabled compatibility evidence for human API approval. Use explicit bindings and suppress duplicate authored or ambiguous tracks. Exercise real minimal and full reader, host changes of key and edition, hidden-to-arranged transitions, clamped gains, independent mute and external callback delivery. Preserve authored LH when automatic backing is skipped.
- **Verify** `node validation/harmony.mjs && npm run test:api && npm run test:clock-contract && npm run test:clock-embed && npm run test:playback-follow`. Negative control counts an extra TAB attack. Verify no native attack under external clock and stable gains after redraw.

### T4 — Twelve profiles and written references

- **Depends on** T3 · **Kind** impl · **Risk** high
- **Owns** T3 source and validation paths plus S/instruments.ts, S/lib/{instrument*,range-fit*,tab/**,prefs.ts}, S/components/InstrumentChooser.tsx
- **Acceptance** AC4 plus slash/LH tests of AC5. Implement dedicated ukulele profile. Test all twelve rows against independent expected written values, range and clefs, phrase fitting and transposition once. Keep reference independent of sounding piano. Validate bass conflicts and diagnostics. Host supplies the CRF mapping, no guessed IDs.
- **Verify** `node validation/harmony.mjs && npm run test:instrument-switch && npm run test:tab && npm run test:transpose`. Negative control picks an inversion despite a feasible root octave. Assert trumpet F7, change key and return, verify bass and label.

### T5 — Pinned shapes, overrides and accompaniment TAB

- **Depends on** T4 · **Kind** impl · **Risk** high
- **Owns** T4 source and validation paths plus validation/fixtures/harmony/**
- **Acceptance** AC5, AC7. Check approved card index and version, store fixture provenance and revision hashes. Where introductory entry cannot be verified, flag unresolved and record missing input. Never approve by default lookup. Resolve once per change, drive frets and pitches from tuning plus actual string assignments, retain slash bass, invalidate overrides on edit. Provide deterministic fixture regeneration and comparison, no external checkout required to test.
- **Verify** `node validation/harmony.mjs && npm run test:tab && npm run test:tab-bake`. Compare F/C 2–1–1 against played pitches, muted bass and exact TAB. Corrupt a chord hash and require rejection. Cover key/capo invalidation and re-entrant tuning.

### T6 — Frames, pagination and print

- **Depends on** T5 · **Kind** ui · **Risk** high
- **Owns** T5 source and validation paths plus S/components/*Frame*, S/lib/{pdf/**,paging.ts,stave-scale.ts}
- **Acceptance** AC6. Render unique strip and inline frames from T5 shapes. Measure before line layout and pagination. Verify accessible fallback, readable labels, no overlay collisions or clipping, no new attacks while switching modes.
- **Verify** `node validation/harmony.mjs && npm run test:layout && npm run test:pdf`. Check 390×844 and 1280×820 and multi-page PDF. Negative control removes reserved height under a dense change.

### T7 — Consumer contract and regression gate

- **Depends on** T6 · **Kind** impl · **Risk** high
- **Owns** validation/harmony*, validation/fixtures/harmony/**, root package.json (validation scripts only), packages/pepperscore/README.md
- **Acceptance** AC1–AC8 together. Add the deterministic harmony suite to test:validation. Run all six named examples, twelve profiles, disabled legacy path, packed typed host, hidden/visible transitions, external clock, TAB plus notation and print. Document actual onReady IDs, failure diagnostics and per-arrangement host responsibilities. Any production gap returns to its owner.
- **Verify** whole item plus `npm run test:pack && npm run test:pdf:firefox && npm run test:pdf:webkit`. Deliberately drift one derived fixture and show regeneration check fails, then pass clean. Report device and consumer checks separately.

## Merge order

T1 → T2 → T3 → T4 → T5 → T6 → T7. Independent cross-vendor plan approval precedes dispatch. Each code PR needs a fresh independent review, green checks and human merge authority under §5a when outside small auto-merge limits. No npm publication or deployment.

## Risks

Coordinate before touching overlapping 0031 paths. A missing card crosswalk limits exact beginner coverage only. A new dependency or changed public contract returns to the human. Keep consumer data, song assets and release operations outside this plan.
