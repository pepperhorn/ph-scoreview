# 0034-t8 — MusicXML Part Roles v1 (Codex → lead)

- 18 December 2026 · Return · Ledger 0034 · OpenAI gpt-6.3-astra · Outcome done · closed via #106
- [Dispatch](2026-12-18-0034-t8-part-roles--lead-to-codex.md) · [AC9](../specs/0034-timed-harmony.md) · [R1–R4](../specs/0034-part-roles.md) · [Plan T8](../plans/0034-timed-harmony.md) · [Intake checks](2026-12-17-0034-first-songs--firstsongs-to-lead.md#required-checks-for-the-t8-and-t3-dispatch-handoffs)
- Branch `orch/0034-t8-part-roles` · Worktree `/home/shaun/.t3/worktrees/ph-vexflow-view/t3-a05be6be-5cbdee938580712a` · Port 5548 reserved. Tests use the repository loopback harness.
- Base `2e650814bc9472588fa0ae95ab0678bd525fd47e` contains #103 at `daa6a0ad824ba3b1d41f82cfa9e185e09dcf8171`. Acknowledgement `1e78ade` was the first commit.
- Tested code `5af1ab0d764f89e065089a2866a8b716d6078f6f` · Tree `7e6c35d58c80bfd79b40a5cee0e1dbdcc6db89d3` · PR [#106](https://github.com/pepperhorn/ph-scoreview/pull/106)

## Goal and scope

Resolve authored staff roles and requested backing privately. The change covers the two task handoffs, `packages/pepperscore/src/lib/{import,import-protocol,import.worker,notation/musicxml-source}.ts`, `lib/part-roles/{rules,resolve,resolve.test,source}.ts`, `validation/harmony{,-roles}.mjs` and `validation/fixtures/harmony/part-roles.musicxml`. I left the 0036 reservation, 0031 worktree, public entries, parser oracle, persistence, consumers and dependencies untouched. No release, deployment or merge.

## Second review corrections

[Review 6400261516](https://github.com/pepperhorn/ph-scoreview/pull/106#pullrequestreview-6400261516) covered `b0193dd4e61f5372358b2c74e2d57b4537882ee9`. [Ledger cc98e36](https://github.com/pepperhorn/ph-scoreview/blob/cc98e36/docs/wip/LEDGER.md) records the three accepted corrections.

### Broken and fixed evidence

I added the tests first and ran the focused Vitest and isolated Chromium commands below against the reviewed implementation. Eight of 39 unit tests failed. Both direct and worker imports reported a false host conflict for P1-2. The corrected tree passed all 39 tests and both import paths.

| Part fields and source | Before on screen / print | After on screen / print |
|---|---|---|
| Host chords, visible false, print false | P1-2 / P1-2 | empty / empty |
| Same with explicit accompaniment | empty / empty | empty / empty |
| Embedded chords and flags, host staff reference | P1-2 / P1-2 | empty / empty |
| Embedded chords, flags and staff reference | P1-2 / P1-2 | empty / empty |
| Host mute false, print false | both / P1-2 | both / empty |

Each row uses a two-staff piano with staff 2 assigned reference. The reviewed implementation also lost print false when the part set audible true or mixer true. The corrected tree keeps it in both cases. Direct and worker checks use the harmony fixture with the teacher and separate reference still present. The table shows only piano staves.

- Rules above the winning reference can conflict with it. Lower fields remain inherited. The reference has no function, sound or mixer row. P1-1 keeps chords and only bass is generated in the classified cases. Empty print still reports its own diagnostic. Higher conflicting overrides and invalid fields on the reference itself still fail. The first review's inverse case still gives P1-2 chords at 40 under `[REF]` and only P1-1 reports a conflict.
- The repeated empty key in `"staves":{"":{},"":{}}` shared the part-level duplicate key. The reference sounded on the reviewed implementation. The part now has a separate internal key, the invalid staff key gets a diagnostic, and the valid part stays silent and mixer-free.
- A rejected reference without surviving fields was hidden by saved settings until practice began. Practice now preserves that visibility while another student is selected. Even an explicit request to print references leaves the screen unchanged. The original settings stay intact.

### T3 decision and verification

As directed, the non-reference fallback remains unchanged. A rejected `{"audible":false,"gain":200}` alone keeps its silence restriction. With a valid host `visible:true` and no role, the remaining binding uses its normal sound default. No role is inferred. T3 should confirm this distinction before exposing the options. Guide exclusion, public approval and interaction checks remain as recorded below.

The initial correction `6d958c9eeb78852f6f0501a85b266edb5439c6dd` and the tested code at the top passed the [dispatch commands](#verification) on the same WSL2 environment. I ran npm ci and Chromium setup, the 39 role tests, all four focused suites, check, build, manifest and all 31 validation suites before and after orch-deslop. Cleanup put all five priority layers in one list, removed a test branch based on object identity and checked the independent print request. Only the handoff changed after the tested commit.

Both rounds matched all 90 public exports and passed both offline XSD checks. The reversed order exited 3 at identification. Each temporary inversion of host precedence failed at the named split-staff assertion with guide at 80 instead of accompaniment at 0. I restored the file byte for byte and the same Chromium check passed. The output below comes from the required suite. No separate timing benchmark or budget changes.

```text
Split-staff precedence, classified guide, silent owner, mirrored TAB, practice cursor and baseline passed
Streaming MusicXML reader matches the DOM importer
Tests  755 passed (755)
Tests  295 passed (295)
PDF large score (chromium, 30 parts x 12 bars): export 11476 ms, 3 pages, longest timer gap 201 ms {"engraving":10,"annotating":127,"composing":201}, longest long task 93 ms; cancel latency startup 0 / mid-page 17 / between pages 15 ms
```

## First review corrections

These results cover `0019cbeabf52aa60fde10b67d11b11cc70bb229c` on tree `6979d43b8baf5efbeb7b6ee148d9be117acdc475` before the second review.

[Review 6399355690](https://github.com/pepperhorn/ph-scoreview/pull/106#pullrequestreview-6399355690) covered `96ae37f7c9fafced4a6c63eb1fd360812791e88c`. The lead accepted all three findings in [ledger 5651a04](https://github.com/pepperhorn/ph-scoreview/blob/5651a04/docs/wip/LEDGER.md).

### Reproduction and result

I applied the regression tests to the reviewed implementation before changing the resolver. The focused Vitest command below reported six failures and 21 passes before I added the repeated-reference case. The isolated Chromium command below also failed on the expected P1-2 membership assertion. The corrected tree passed both.

1. The resolver used the presence of any field as proof of a valid role. An invalid embedded reference with gain 200 became audible under host gain 50 or host visibility true. An invalid host reference did the same above embedded gain 60. A rejected part reference with a duplicate gain also exposed staff 2 at gain 50. Both direct and real worker imports put P1-2 into the audio and mixer lists and selected it for the cursor. All four cases now preserve silence, exclude the reference from the mixer, cursor and practice, and keep the valid field. A valid lower `[ACC]` still sounds.
2. The part rule lost its fields because the inherited `[REF]` marker was checked before the staff role. Staff 2 initially had no function and gain 100. The resolver now checks against the winning role. Direct and worker imports both gave P1-2 chords at 40 and added only bass. P1-1 remains a silent reference with no function. Only P1-1 reports a conflict. Rejecting those fields on a known reference leaves ownership certain. Faults that leave an authored owner uncertain still suppress automatic backing.
3. An unterminated JSON string containing 4,096 escaped quotes triggered two key parses before the syntax error. The regression counts calls without a timing budget. It now sees only the failing parse of the whole text. After successful syntax validation the decoder scans the original text for duplicate decoded names before using any values. Direct and worker imports agree on malformed JSON and escaped duplicate `gain` keys.

### Edge cases and T3

- An invalid host envelope, unsupported or repeated version, conflicting suffixes, differing duplicate metadata or duplicate role keys contribute no role. Lower valid layers win. With none, the legacy part can sound. The decoder never chooses the last value of a repeated key.
- Repeated final `[REF]` markers and identical copies of a reference field still report errors. When no valid role survives, the resolver keeps only the silence restriction. It does not apply a duplicate gain, clean an invalid suffix or create a valid binding from the rejected declaration.
- T3 should document that guides and references are ineligible as student targets. Selecting only one produces a practice diagnostic. Guides stay independently mixable. T3 still owns public API approval and the integration checks below.

### Verification after corrections

Both the initial fix `ff489a42c8547b141766edd315e027f5c127caea` and the final tree passed all 28 role tests, workspace check, build, manifest, harmony, parser differential, API and clock. Each run compared 90 exports to the dispatch archive, repeated both XSD orders and demonstrated the same precedence failure and recovery as the original control. The source file matched the saved copy after each restoration.

The initial fix passed full validation, including the large PDF at 216 ms. Orch-deslop removed duplicate assertions and XML pattern matching and separated reference safety from ordinary defaults. A further test caught one case on that first fix. Identical copies of the same invalid reference with gain 200 could still sound. The final tree keeps the silence restriction and passes that case. I reran setup and all checks on the final tree.

The first post-cleanup validation attempt stopped in `validation/harmony-timing.mjs` at `missingPack`, before the T8 checks. Chromium captured 10,769 of 11,025 samples. The focused suite had passed. The unchanged tree passed the full 31-suite rerun. The large PDF gap was 222 ms against 500 ms. There was no exclusive timing window, and I changed no thresholds.

```text
Missing bass pack, isolated piano -43.24 dBFS
Split-staff precedence, classified guide, silent owner, mirrored TAB, practice cursor and baseline passed
Streaming MusicXML reader matches the DOM importer
Tests  744 passed (744)
Tests  295 passed (295)
PDF large score (chromium, 30 parts x 12 bars): export 14164 ms, 3 pages, longest timer gap 222 ms {"engraving":19,"annotating":101,"composing":222}, longest long task 87 ms; cancel latency startup 0 / mid-page 23 / between pages 14 ms
```

## Original dispatch evidence

The following results cover `89ed528b19ba18f818d76a2563eb9c3dac67c48a` on tree `946dab537dc6e9758875950ff6d922a5752dda46`. The corrections and current results appear above.

### Proof of done

- R1. Chromium compared [the same source](../../validation/fixtures/harmony/part-roles.musicxml) in direct and worker imports, before and after the deferred timeline, MXL, equivalent timewise and XML serialization. The results include P1 → P1-1 and P1-2, A-B → A-B-1, and P3 → P3-1. The teacher has source ordinal 2. The original bytes and unrelated edition field survived. Bad JSON and an escaped duplicate gain produced embedded diagnostics on A-B. The guide marker remained muted and no backing was generated.
- R2. All 19 resolver tests passed. They cover the six requested marker labels, exact IDs, valid repeated measures versus duplicate timewise parts, metadata loss, renaming, own keys, conflicting suffixes, invalid host over embedded reference, suffix stripping before staff numbering, and all five explicit layers including false and zero. The tagged choir projected microphone for Soprano, Bass Solo and Bass while the score retained piano, bass guitar and bass guitar. MIDI and drum overrides survived. Standard hints, unbound and disabled settings retained legacy behaviour. Chromium also compared ABC, MEI and MIDI to disabled output, apart from the unsupported-format diagnostic.
- R3 and pure R4. The left hand owns chords and the teacher doubles melody. Requesting both adds only bass at 75. The reference owns no sound or mixer row. A guide gained a voice when unmuted. The TAB mirror did not add an owner. Two chord players stayed distinct and an ineligible owner still reserved its function. Ambiguous backing stayed suppressed across hiding, muting and zero gain.
- Left-hand practice with the melody explicitly visible selected P1-2 for the cursor and print. Switching to the right hand restored the melody cursor. Mix remained 100, 35, 50, 100 and 45 in track order. Empty and reference-only screens yielded no cursor. Empty print yielded a diagnostic. An unbound practice edit survived exit at 30 with the baseline at 100. Disabling restored 100 and cleared the session.
- Negative control. In a temporary local edit to `mergeRules`, I applied the host staff before its parent, keeping the embedded order intact. A loopback Vite page ran `checkPartRoles(browser, port)` from [the harmony runner](../../validation/harmony-roles.mjs) with Playwright Chromium. It exited 1 at `split-staff precedence: host staff beats host part, which beats embedded staff`. The left hand became a visible, muted guide at gain 80 instead of hidden, unmuted accompaniment at 0. I restored the file, compared it byte for byte and reran the same entry point. Both the first and post-cleanup controls failed as expected and passed after restoration. The staged tree remained unchanged.

To reproduce the isolated precedence check from the repository root, run this once with the local swap and again after restoring it.

```bash
node --input-type=module <<'JS'
import { chromium } from 'playwright-core';
import { startVite } from './validation/lib/ports.mjs';
import { checkPartRoles } from './validation/harmony-roles.mjs';
const { port, server } = await startVite();
const browser = await chromium.launch({ args: ['--no-sandbox'] });
try { await checkPartRoles(browser, port); }
finally { await browser.close(); server.kill(); }
JS
```

### Verification

Setup began after the lead released the 0036 timing window. Linux 6.6.87.2 WSL2, Node 26.12.0, npm 11.20.0, Chromium 153.0.8010.12 and libxml 2.15.3. Setup succeeded. npm reported 14 audit advisories. Dependency changes are outside T8.

```bash
npm ci
npx playwright-core install chromium
npm run test -w pepperscore -- --run src/lib/part-roles/resolve.test.ts
npm run test:harmony && npm run test:parser-diff && npm run test:api && npm run test:clock
npm run check && npm run build && npm run test:manifest && npm run test:validation
git diff --check main...HEAD
git diff --stat main...HEAD
```

I built the dispatch version of the package in a temporary git archive using the same installed dependencies. I compared the emitted declarations for index, audio, instruments, PepperScore props and sound players byte for byte. I also compared the sorted export lists and compiled strict TypeScript equality assertions for every exported type and value across the three package entries. Both comparisons passed on the first and final trees, including all 90 exports.

The first candidate `e0cf82612de29a92f1f7cab2c06f17e08f29ba8d` passed check, build and manifest. Full validation failed at the final PDF timing assertion. That run included all four focused suites. Separate harmony runs timed out twice at the existing `toggleDuringHold` render check before the T8 cases. The 30-part, 12-bar Chromium PDF export recorded a 2,324 ms maximum gap against 500 ms. Two `PDF_LARGE_ONLY=1 npm run test:pdf` retries recorded 1,565 and 551 ms. On the unmodified dispatch archive `PDF_LARGE_ONLY=1 node validation/pdf.mjs` also failed at 662 ms. These were separate runs under varying host load. No thresholds changed.

I ran orch-deslop over the diff, return and PR text. I removed diagnostic string matching from generation and tightened the MXL byte comparison. New regression tests failed on the first implementation when a duplicate gain discarded a clear reference and inherited practice input selected a student. The decoder now drops repeated values while preserving unambiguous silence, and practice checks own fields. Both regressions passed on the tested tree.

After cleanup, the workspace check, build, manifest, harmony, parser differential, API and clock suites all passed. The full 31-suite validation passed in one run. The 5 MB score imported without main-thread long tasks and highlighted the next undrawn system after 66 ms. The large PDF export passed at 257 ms against 500 ms. I verified that the commit tree matches the staged tree from these runs. The original return commit changed only this handoff.

```text
Split-staff precedence, classified guide, silent owner, mirrored TAB, practice cursor and baseline passed
Streaming MusicXML reader matches the DOM importer
Tests  735 passed (735)
Tests  295 passed (295)
PDF large score (chromium, 30 parts x 12 bars): export 21786 ms, 3 pages, longest timer gap 257 ms {"engraving":16,"annotating":149,"composing":257}, longest long task 143 ms; cancel latency startup 0 / mid-page 25 / between pages 28 ms
```

### Offline carrier check

Downloaded `musicxml.xsd`, `xml.xsd`, `xlink.xsd` and `catalog.xml` from [W3C MusicXML v4.0/schema](https://github.com/w3c/musicxml/tree/v4.0/schema) into one temporary directory. MusicXML XSD SHA-256 `bfe37ed25a9ec00e6f2591d53df260b84efe12aed209ba3ac0a76f9287665a99`. The local catalog resolves both imports. No network or schema download is needed by the tracked payload checks.

```bash
export XML_CATALOG_FILES="$schema/catalog.xml"
file=validation/fixtures/harmony/part-roles.musicxml
perl -0777 -pe 's{(<identification>.*?</identification>)(\s*)(<part-name>Piano</part-name>)}{$3$2$1}s' "$file" > "$schema/reversed.musicxml"
xmllint --nonet --noout --schema "$schema/musicxml.xsd" "$file"
xmllint --nonet --noout --schema "$schema/musicxml.xsd" "$schema/reversed.musicxml"
```

The original passed. The second command exited 3 and reported unexpected `identification` at line 6.

## Decisions made

- Request role collection at MusicXML import. The worker carries the result with the score header. A WeakMap keyed by the source document keeps it through a redraw and isolates a fresh import. A score imported without collection needs a new opt-in import before binding. The score keeps raw labels and the original instrument and soundfont. Choir inference runs on a separate view with cleaned names.
- Role configuration and practice edits never mutate the saved baseline. A tagged key includes arrangement, revision and either source part plus staff or backing function. Resolve once on the full authored score before any visibility filter. Unclassified eligibility and declared ownership are independent of effective sound.
- For the ABC guide, ABC behaviour is unchanged. The resolver reports unsupported format for ABC, MEI and MIDI.

## Follow-ups

T3 owns public names and approval, UI, audio, persistence and PDF integration. Test full saved choir parts including instrument, gmSoundfont, switch, visibility and volume across load, practice, enabled unload, disable and reload. Check clean inference against unmodified raw defaults, a distinct saved choice and a deliberate new pick. Guard empty screen and print before reader and renderer fallbacks. Verify both clocks through seeks, rests, student changes and print, including host callbacks and zero native attacks in external mode. No interactive or device proof at T8. S48–S50 remain separate. No open T8 product questions.

GBrain consulted at `projects/scoreflow-music-reader` and `projects/scoreflow-music-reader/timed-harmony-0034`. The lead can promote the source mapping and saved-inference distinction after review.
