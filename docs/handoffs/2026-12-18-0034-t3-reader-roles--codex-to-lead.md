# 0034-t3 — Reader part roles (Codex → lead)

- 2026-12-18 · Return · [Ledger 0034](../wip/LEDGER.md) · [Dispatch and ack](2026-12-18-0034-t3-reader-roles--lead-to-codex.md)
- [Plan T3](../plans/0034-timed-harmony.md) · [AC3 and AC9](../specs/0034-timed-harmony.md) · [R1–R4](../specs/0034-part-roles.md) · [T8](2026-12-18-0034-t8-part-roles--codex-to-lead.md) · [First Songs](2026-12-17-0034-first-songs--firstsongs-to-lead.md)
- Branch `orch/0034-t3-reader-roles` · T3 checkout `/home/shaun/.t3/worktrees/ph-vexflow-view/t3-56ba14fd-d62ee67bf9b0190b` · Port 5543 unused. Validation owns ephemeral ports.
- Dispatch base `cf962d1c846fd0b0b62a579d208cd699283390df` contains #106 merge `5af217a7542d3787d747b18cffb58e7c1f6059e3`. Approved plan blob `a6956b4b88fe2d38e12ef570f0299b7386cc5798`.
- [Merged PR #107](https://github.com/pepperhorn/ph-scoreview/pull/107) against main from `orch/0034-t3-reader-roles` · Closed at 887c337 after independent approval, green CI and post-merge verification

## Goal and scope

Apply T8 once across the reader, practice, mixer, both clocks and print. Keep ordinary settings and source data intact. The branch changes the two T3 handoffs, package README, component, PDF overlay, public type exports, styles, private role, harmony and timeline code and tracked validation. No 0036 reservations, 0031 work, ledger, file-state schema, dependencies, consumers or catalogue changes. No publication or deployment.

## Contract for human review

The [host example and XML](../../packages/pepperscore/README.md#part-roles-and-ensemble-practice), [public types](../../packages/pepperscore/src/lib/part-roles/contract.ts), [rule and diagnostic fields](../../packages/pepperscore/src/lib/part-roles/rules.ts) and [typed consumer](../../validation/harmony-contract.ts) specify the T3 surface. The following is one proposal. Approval is still required.

### T3 decisions made

1. Put optional `accompaniment` inside `partRoles?: false | PepperScorePartRoles`. Omitted and false bypass role processing. Require nonblank `arrangement`, `edition` and `revision`. In `bindings: { version: 1, parts?, generated? }`, use the exact XML part ID and canonical one-based decimal staff keys in `staves`. For files use one UTF-8, XML-escaped JSON object with version 1 and one part rule under `score-part/identification/miscellaneous/miscellaneous-field[@name="pepperscore.partRoles"]` before `part-name`. A final [ACC], [GUIDE] or [REF] supplies a role only. Use host data to recover from lost metadata.
2. Keep `onReady` reader `id`, ordinal `sourcePart` and `switchable`. Add optional validated `partId` and numeric `staff`. Report raw/mapped transitions again. TAB and harmony use reader IDs. Never bind mirrors or infer identity by splitting a string. Scope opaque keys by arrangement, edition, revision and either authored part plus staff or generated function. Clear the overlay on a different document, different scope or disable. The host owns preferences across sessions.
3. `role` is melody, accompaniment, guide or reference. `function` is melody, chords, bass, percussion or other. `audible` controls eligibility. Resolve `visible`, `print`, `mixer`, `mute` and finite `gain` (0–100, default 100) separately. Apply safety, host staff, host part, practice view/print, session, embedded staff, embedded part, marker, then winning role defaults. Explicit false and zero win. Melody defaults on. Accompaniment hides and omits print. A guide also starts muted. References default visible and printable and stay silent, muted and mixer-free. Session controls clamp gain. Invalid configuration rejects the target rule as a unit.
4. `practice.targets` selects whole musical parts or individual `{ partId, staff }` entries. **Exclude guides and references as students.** Reject missing, overlapping or empty selections. Visible student, melody, then other visible music take cursor priority even at gain zero. Follow score time through rests. References retain their screen settings. Practice omits reference print unless requested. **Allow `printReferences: true` to print a rejected reference hidden by saved visibility.** It remains silent and hidden on screen. Explicit host print fields still win.
5. **Keep T8's rejected non-reference fallback.** For example an invalid rule with `audible: false, gain: 200` retains silence only when no valid binding remains. A valid visible-only binding can restore ordinary eligibility. A rejected reference requires an explicit valid role to replace its silence. Bound tracks ignore saved gain and visibility. Unbound practice gain starts at the saved value, survives exit in the overlay and clears on disable. A saved sound equal to raw inference counts as unchosen. The schema cannot distinguish a deliberate identical pick on reload.
6. `accompaniment.staffId` must map to a melody staff with harmony. Only `generate` requests chords or bass. An optional `generated` entry must match role accompaniment and its key's function. Generated audio never prints or appears as a score staff. Distinct authored owners reserve functions even at zero gain or ineligible for sound. Ambiguous owners block generation. A classified melody guide allows missing backing. `reference` requests an additional silent stack only with its melody and no authored reference. `printReference` overrides that stack's print setting independently. Defaults are off for generation and reference.
7. `onPartChange({ id, key, edit })` requests an edit. Controlled fields wait for host updates. `onMixChange(PartMix | null)` reports effective tracks, controls, instruments, cursor, reference flags and diagnostics with origin, target and reason. `onPlaybackEvents(PartPlayback | null)` supplies a replacement schedule with BPM, semitones, duration, track ID/key, optional note ID, MIDI, velocity, performed start and sound-end seconds, and harmony source IDs, occurrences, symbols and onset seconds. Null retires data. A host applies mix separately to held notes and handles clock seeks. An external clock never schedules native audio.

### Proposed extension for T4–T6

The following type sketch compiles against the T3 build. These fields are for review only. T3 does not export or consume them. T7 owns final packed integration.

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
type ProposedPartRoles = Omit<PepperScorePartRoles, 'accompaniment'> & {
  accompaniment?: Accompaniment & {
    profile?: AccompanimentProfile;
    rangeLevel?: RangeLevel;
    chordVoice?: 'piano' | CardFace;
    shapes?: ShapeBundle;
    frameMode?: FrameMode;
  };
};
```

- Map immutable instrument IDs in the host. Omitted profile keeps T3 behaviour. Use the selected range level, otherwise the reader level (default intermediate). Follow the First Songs profile table, existing sounding ranges, written clefs, TAB eligibility and AC4 ranking. Resolve concert pitch once. A student reference inversion changes no bass, chord label or audio.
- Proposed inclusive beginner, intermediate and advanced melody ranges for treble re-entrant ukulele are C4–C5 (60–72), C4–E5 (60–76) and C4–A5 (60–81). Preserve G4 C4 E4 A4 string order (67, 60, 64, 69). Add no GM voice, instrument enum or saved value. For instructional bass-clef piano LH propose C3–C4 (48–60), G2–E4 (43–64) and C2–G4 (36–67), with at most an octave per simultaneous stack. These are proposed teaching limits. Flag impossible stacks. Keep authored rhythms, approved shapes and T3 sounding piano/bass registers independent.
- Default chord voice is piano. Select an explicit card face for fretted backing. `guitar` means the verified introductory six-string choice. Validate the song, edition, revision, hashes and library version against the pinned source. Match exact spelling including slash, key, capo, face and tuning. Use a source-event and performed-occurrence override before song default before approved card. Number strings from 1 at the treble edge, store in playing order, use absolute frets from the capo, zero for open and null for mute. Validate positions, fingers, barres, base fret and realized pitch hash. Reject stale or conflicting entries. A changed key or capo requires a new lookup. Keep chord text and report missing shapes visibly and to the host.
- One resolved record drives pitches, TAB and frame. For the approved F/C override preserve F/C and the F top-three card's G–B–E frets 2–1–1 (A–C–F), with independent C bass. No general slash stripping. Frame mode defaults off. Strip uses first-use shape order. Above-chords anchors at changes. Both reserves space for both before pagination. Provide accessible fingering descriptions on screen and preserve print layout. Changing frames never retriggers audio.

## Acceptance criteria and evidence

Local proof uses synthetic scores and Chromium 153.0.8010.12 on Linux, Node 26.12.0 and npm 11.20.0. [Reader fixture](../../validation/harmony-reader.html) and [browser assertions](../../validation/harmony-reader.mjs) run at 1280 × 820 with reduced motion. [Harmony runner](../../validation/harmony.mjs) includes [T8 import checks](../../validation/harmony-roles.mjs). No physical instrument, listening, live consumer, production or publication checks.

- [x] R1–R2. Retain T8's [source and resolver coverage](../../packages/pepperscore/src/lib/part-roles/resolve.test.ts) and [schema proof](2026-12-18-0034-t8-part-roles--codex-to-lead.md). Reran worker, MXL, timewise, direct import, round trip and duplicate checks. Verified part P1 → P1-1 and P1-2, A-B → A-B-1, P3 → P3-1. Checked ready names, mixer, accessibility, PDF and raw names on disable. Missing source ID, missing harmony staff and unclassified owners diagnose without duplicate voices. Untagged accessibility before and after opt-in matched. Unbound hide still muted the hidden staff.
- [x] AC3 and R3. Each of Melody, Chords and Bass accepted independent mute and gain. Requests preserved controlled 0 and false. Sliders clamped out-of-range inputs at 0 and 100. Two authored chords players each attacked once at zero gain, leaving only generated bass. The A-B-1 ID from `onReady` drove notation plus guitar TAB, eight engraved staves and five initial attacks (48, 52, 55, 60, 64). Transpose +2 moved every event by two with stable keys/times. Edition switch replaced keys and reset all gains and mutes. Disabled mode retired both callbacks.
- [x] R3 print. For screen [1, 4], final PDF worker SVG contained [2] alone. The downloaded PDF contained Lower and omitted Upper, Tutor and Chart. That LH was audible without a mixer row. Reference-only [4] and empty [] had no cursor. Empty print disabled Save without engraving pages. A rejected hidden reference stayed silent on screen [2] and appeared with Chart on print [2, 4] when requested. A silent student followed a note and a rest with generated backing. Independent PDF reference selection changed ten staff instances to five without changing the screen or schedule.
- [x] R4. In minimal role-only and full combined mode under both clocks, play → LH → guide unmute and melody mute → seek to 0.6 s → print in full → RH → LH → exit. Staff 2 and then 1 received the cursor with the reference on staff 4 visible and silent. Mix keys stayed put. One schedule. Native attacks and actual buffer starts totalled 6 minimal or 8 full, exactly one per eligible track at play and at seek. Zero external native starts. Final gains in RH, LH, guide, reference and optional bass order were 100, 35, 50, 100 and 45. Guide started silent, melody ended muted. No reference attack.
- [x] R4 persistence. With tagged choir, full IndexedDB `parts` comparison covered P1-1 hidden piano 65, P2-1 visible bassguitar 100, P3-1 visible piano 100 and P4-1 visible piano 100 with a flute switch. Both marked choir voices used microphone while enabled. Session gain 55 and unbound practice gain 30 survived practice exit. The write-ahead record captured by `pagehide` immediately after a pending write matched the baseline. Reload disabled restored the original view, sounds and 65/100 controls. Fresh records, late opt-in, earlier and later explicit violin picks also passed.

## Verify with

Run from the repo root. The full validation command includes `test:harmony`, `test:api`, `test:clock-contract`, `test:clock-embed`, `test:playback-follow` and `test:pdf`. Use Poppler for PDF text extraction.

```bash
npm ci && npx playwright-core install chromium
npm run check && npm run build && npm run test:manifest
node_modules/.bin/tsc --strict --noEmit --moduleResolution bundler --module esnext --target esnext --skipLibCheck validation/harmony-contract.ts
node validation/harmony.mjs
npm run test:validation
git diff --check main...HEAD
git diff --stat main...HEAD
```

First candidate `7fb5b34e87f45d3fcf6f3654e1d80a9ee62db05d` passed through instrument switching. The final PDF suite timed out waiting for a font-failure alert at [validation/pdf.mjs line 831](../../validation/pdf.mjs#L831). The fit effect cleared the save error. A first retry still served the stale demo. After `npm run build`, `npm run test:pdf` passed on `6baea8de59320e438562bd07974830134e1564ed`, including retry and a 261 ms longest large-export timer gap.

On the cleaned tree two runs exceeded the 800 ms editor redraw limit at 911 and 845 ms. The unchanged isolated `npm run test:editor-browser` retry peaked at 454 ms. Repeating from the editor through PDF peaked at 702 ms for editor redraws and passed all remaining checks. A fresh complete `npm run test:validation` run passed with all editor redraws at or below 316 ms. No threshold changes.

The cleanup removed non-null assertions in mixer rows, a duplicate cursor return and PDF message matching. It kept only the import revision for late enablement and corrected inherited fields. The new own-field test on the original candidate saw [P1-2, P3-1, backing:bass] instead of [P1-2]. It passed after validation used the copied own fields.

### Negative controls

Ran separately in disposable archives of the initial and cleaned trees. The clean sources matched the checkout byte for byte after each restoration. No fault injection is committed. Repeat each check with this focused runner after applying its one fault, then after restoring the file. Both failure and recovery are required.

```bash
node --input-type=module - checkMirror <<'JS'
import { chromium } from 'playwright-core';
import { startVite } from './validation/lib/ports.mjs';
import * as suite from './validation/harmony-reader.mjs';
const { port, server } = await startVite();
const browser = await chromium.launch({ args: ['--no-sandbox','--autoplay-policy=no-user-gesture-required'] });
try { await suite[process.argv[2] ?? 'checkReaderRoles'](browser, port); }
finally { await browser.close(); server.kill(); }
JS
```

- `checkMirror` in [PepperScore](../../packages/pepperscore/src/components/PepperScore.tsx). Just before the scheduled `player.start`, call it twice for the first event with a TAB mirror. “notation plus mirrored TAB must attack each of the five pitches once” failed with 6 vs 5. Restored result 5.
- Substitute `checkPrint` for `checkMirror`. In `pdfSnapshot`, pass `printHiddenIds.filter(id => id !== 'P1-1')` to `hiddenPartIds`. “PDF staff membership excludes every nonprinting staff” failed with [1, 2] vs [2]. Restored result [2].

### Compatibility

Compiled declarations from the archived dispatch base and compared them with each candidate via TypeScript's module exports and strict mutual assignability, using `typeof` for values. Checked 39 prior root, 23 audio and 28 instruments exports. All 90 passed. Root now has 52, with 13 type additions and no runtime export additions. The strict consumer covers omitted, false, roles alone and combined, plus expected errors for a mismatched generated key and a printable generated track. T7 still owns the fresh packed host check.

## Return and open questions at handback

- Outcome done · Ack `42ff172e227733991a49c0c6ef2ce21a15ef4f93` · Tested code `d58a326ae1f17debeceafa35ab8a1f0fb17651f9` (tree `b5757626e3a275ff6f67fe2ff9ef8ded9d4f5ca9`). Later handoff changes are documentation only.
- GBrain pages consulted were `projects/scoreflow-music-reader` and `projects/scoreflow-music-reader/timed-harmony-0034`. For the lead to promote, keep the raw import baseline separate from cleaned labels and inference. Rebuild the demo before testing an overlay change.
- Existing install audit reported 14 advisories (7 moderate, 4 high, 3 critical). Dependency changes are outside T3. No ABC import change.
- Lead to arrange independent review, green checks and explicit human approval of the public contract, including the three fallback and practice decisions above, profile limits and merge. Keep the 0036 reservation in force. Follow the integration and revalidation order in the plan when it lifts.

Verification tail for the cleaned tree follows.

```text
GM manifest: 128 local packs, 16 icons and playable voices verified.
Sound packs: complete pack.json, generated core (19 FluidR3 sounds) and versions passed
Both view using onReady ID A-B-1 initial attacks [ 48, 52, 55, 60, 64 ]
PDF contains only hidden LH (Lower), screen RH and reference. Reference-only, empty and restored views passed.
full external LH, seek, RH, LH, exit. Attacks: 0 gains: [ 100, 35, 50, 100, 45 ]
full native LH, seek, RH, LH, exit. Attacks: 8 gains: [ 100, 35, 50, 100, 45 ]
Silent melody followed through a rest, generated reference printed on request and omitted independently.
Untagged parity, legacy hide and mute, rejected reference printed only on request and excluded guide passed.
API: chrome presets, control overrides, settings mapping, exported host-hook types, click hit testing and no page URL reads passed
Clock contract: 11 onsets within 1 ms (pickup, tempo 120 → 60 → 180 mid-bar) passed
Tests  755 passed (755)
Tests  295 passed (295)
Native and external clocks, host and internal scrolling, manual overrides, cancellation and reduced motion passed
PDF large score (chromium, 30 parts x 12 bars): export 23315 ms, 3 pages, longest timer gap 340 ms {"engraving":21,"annotating":229,"composing":340}, longest long task 199 ms; cancel latency startup 0 / mid-page 23 / between pages 18 ms
Done Fri Dec 18 00:34:22 UTC 2026
```

## Lead closure · 2026-12-18

[PR #107](https://github.com/pepperhorn/ph-scoreview/pull/107) merged at 887c337 with human approval for the T3 contract. Independent post-merge validation passed all 31 suites. The [ledger](../wip/LEDGER.md#log) records the remote evidence and local timing misses. T4–T6 extension proposals remain separate.
