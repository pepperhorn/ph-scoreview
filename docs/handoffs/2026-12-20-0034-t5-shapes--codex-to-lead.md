# 0034-t5 — Pinned chord backing (Codex → lead)

- Date 2026-12-20 · Return · [Dispatch and acknowledgement](2026-12-20-0034-t5-shapes--lead-to-codex.md)
- [Plan T5](../plans/0034-timed-harmony.md#t5--pinned-shapes-resolver-and-sound) · [Card verification and missing shapes](../specs/0034-timed-harmony.md#card-verification-and-missing-shapes)
- Branch `orch/0034-t5-shapes` · Worktree `/home/shaun/.t3/worktrees/ph-vexflow-view/t3-1fe0e952-f81f5f6692d7551c`
- Dispatch `59778bb1686c1e50531ee7bf144d8740dee4850b` · Acknowledgement `489fba0` · Full harmony candidate `eaa638aa9e2b8d967dd932a877f68c32e9a718b3` · Final status styling `b3c1568a4c0d41d99b3b0b64136de6d9f618501b`
- Draft PR against `main` for `orch/0034-t5-shapes`. The draft links this return.
- GBrain project context `projects/scoreflow-music-reader/timed-harmony-0034`

## Scope and decisions

The host can supply a pinned card bundle and select top-three guitar, six-string guitar or ukulele for the generated Chords track. Each performed visit resolves its own verified card. A missing match plays piano on the same Chords gain and sends the chord, key, capo, face and reason to the host. The patch covers T5 paths only. T6 frames, T9 accompaniment TAB, consumer gap storage and delivery, and publishing are separate work.

- The import worker hashes only when collecting Part Roles. XML and MXL decoders account for the first BOM. The late opt-in worker records the same hash and timed key data on the retained document. Saved-file hashes and engraved keys use their existing paths.
- Card lookup needs the unfolded concert signature through spelling, including letter changes at zero semitones. The README orders degree changes by value then type, so it writes `G7(subtract3)(alter#5)` where the spec's example lists those degrees in reverse.
- Each playable chord voice has its own player and load failure. Both route to the same track gain. Load warnings keep their existing wording in the omitted-voice path.
- Producer trust is outside PepperScore. Fixture cards have published IDs and revisions and the six-string F index-finger barre uses the pinned Chordl conversion. Synthetic tier-proof cards are test inputs. The README and offline producer explain how to regenerate both the complete golden bundle and the five tampered vectors.

## Proof of done

Local checks used Node 26.12.0, npm 11.20.0, Playwright 1.63.0 and headless Chromium on WSL2. The reader fixtures use 1280 × 820, reduced motion and task port 5545. A temporary runner preload bound existing validation servers to the same port and 0.0.0.0. It changed the listener and corresponding startup URL check only. The checked-in runners retain their usual ports.

| Criterion | Evidence |
| --- | --- |
| Five catalogue pins and tier precedence | The offline producer agrees with the published shape and pitch digests on all five. Three separate synthetic cards yield 55/60/64, 64/67/72 and 60/64/67 as the override and then the default are removed. C ukulele keeps string/MIDI pairs 4/67, 3/60, 2/64, 1/72. |
| Slash, capo and bass | F/C plays 57/60/65 over bass 36. Capo 2 without transposition leaves the bass at 36 and reports the unmatched F/C. At +2 and capo 2 the explicit G/D entry plays 59/62/67 over bass 38. |
| Lookup positions and spelling | Fixed tests cover a custom label, a degree under the same label, staff-numbered signatures, a mid-bar offset crossing a key change, C-sharp at 0 and ±12 with each flip, written C-flat on B-flat trumpet, and a source interval that moves a letter at zero semitones. The golden event `P1-1-h0-1` is at bar 1, beat 1. |
| Source and list validation | The browser imports XML, an MXL with a different unused member and original text, with both eager and late roles and with and without BOM. The source contains `Prélude`. Changing one character produces one bundle status and two distinct gaps. The helper's two-BOM test expects exactly one BOM retained. Isolated digest changes, a valid finger change, malformed and replacement generator hashes, invalid matching entries, duplicate tiers and stale tiers have fixed unit assertions. |
| Performed visits | Tests cover partial first onset, the explicit second pass, restore from source visit 0 into destination bar visit 1, restore from an unperformed ending using the default, and last-source-order dominance on a shared beat. |
| Native and host playback | Fixed MIDI tests cover the same pitches split at the voice boundary, seeks into both and a piano chord whose reference cannot be spelled. Browser assertions check actual nylon and piano sample pack names, one Chords gain, bass and Chords mute, gain on both voices, external event programs and no native starts under host clock. Each voice's pack failure leaves the other voice playable. |
| Reader transitions and ownership | Browser cases show one accessible status in each chrome, and show no gaps for explicit silence or authored chord owners. A profile and a Trombone pick preserve chord events while the melody mix changes. Changing voice, bundle or capo during a stalled nylon pack discards the old run. A focused rerun at the styling commit measured the status above the score fade and without horizontal clipping at 390 px minimal and 1280 px full. |
| Omitted chord voice | A separate dispatch worktree and the final styling commit produced byte-identical JSON for complete mix and event objects, native attack notes/gains/programs, screen engraving and key groups, downloaded PDF text and engraving, and persisted parts. SHA-256 `b730fc3d261b846a6e31f0f6808cf83cdd1b0e834924864ea94f9de7e4607e8f`. The only fixture overlay in the dispatch checkout was validation code. |
| Public declarations | A separate build of the dispatch SHA matches the 397 prior declarations. Added root exports are `CardFace`, `CardShape`, `ShapeChoice`, `ShapeBundle`. Added optional fields are `Accompaniment.chordVoice`, `Accompaniment.shapes`, `PartRoleDiagnostic.missingShape`, `PartPlaybackEvent.gmSoundfont`. `Digit` stays private. The strict typed host compiles and rejects later-task fields. An injected `Accompaniment.future?: boolean` failed, then the restored declarations passed. |
| Ownership | The branch changes the owned reader, role, harmony, timed-key/import, validation and package-documentation paths and the two handoffs. The four reserved renderer files are outside the diff. ABC import is unchanged. |

## Negative controls

Each fault ran alone in a disposable checkout of `eaa638a`. The selected Vitest assertion exited 1 and the same assertion exited 0 after restoring the original file. The control checkout has an empty diff.

| Fault | Failed assertion |
| --- | --- |
| Swap override and default | First tier played 64/67/72 instead of 55/60/64. |
| Apply capo twice after verifying the card | G/D played 61/64/69 instead of 59/62/67. |
| Sort ukulele pairs by MIDI | String 3 / MIDI 60 moved before string 4 / MIDI 67. The pitch digest still matched. |
| Omit the finger from the card-index digest | The valid finger-bearing pin's expected acceptance failed with `Rejected shape bundle`. |
| Fall through an invalid matching override | A lower-tier card appeared instead of `Invalid shape`. |
| Use the restoring bar's occurrence | The restore played 60/64/67 instead of 64/67/72. |
| Join matching MIDI across voices | Three nylon attacks lasted through beat 8 rather than ending at beat 5 and handing off to piano. |
| Inject an extra optional declaration | The declaration comparison rejected `Accompaniment.future?: boolean`. The original 397 declarations matched after restoration. |

## Verification commands and attempts

```sh
npm ci && npx playwright-core install chromium
npm run check && npm run build && npm run test:manifest
npm run test:harmony
npm run test:api
npm run test:audio
npm run test:clock-embed
npm run test:parser-diff
npm run test:pepperscore
node validation/harmony-declarations.mjs BASE_DIST CANDIDATE_DIST t5
node node_modules/typescript/bin/tsc --strict --noEmit --skipLibCheck --module esnext --moduleResolution bundler --target esnext validation/harmony-contract.ts
git diff --check main...HEAD && git diff --stat main...HEAD
```

- Check, build and manifest passed. Astro reported zero errors, warnings and hints. The demo used the built library assets, and the manifest verified 128 local packs and 16 icons.
- The first full harmony run caught changed warning text for a failed bass load. Restoring the omitted-voice wording fixed it. The next full run exited 0 with the existing timing, pack failure, role and profile cases and all T5 browser cases. No timing thresholds changed.
- API, audio tarball, external-clock and parser-diff suites passed in both runs. The parser comparison included a 30-part, 150-measure synthetic import.
- Early focused runs corrected a test discovery suffix, two independently written expected values, the parser's double-BOM test boundary, the import fixture's clock selection and its initial undefined callbacks. The helper test still exercises two leading BOMs. The first declaration gate iteration counted members of the new aliases twice. The final gate verifies the alias declarations directly and compares the previous surface independently.
- All 33 T5 unit cases passed. The default full package run passed 825 of 826 and hit the existing 5-second reference-spelling matrix timeout at load 13.69. An isolated run of the complete package with `npm run test -w pepperscore -- --maxWorkers=1` passed all 826 tests in 25 files. The matrix passed in 2.9 seconds with its original timeout.
- `npm run test:css` passed after the status layering edit. The focused Chromium rerun passed all card journeys and reproduced the dispatch parity digest. The offline fixture regeneration matched the checked-in JSON.
- Logs are under `/tmp/ps-t5-final-*.log`, `/tmp/ps-t5-unit-serial.log`, `/tmp/ps-t5-controls-exact.log`, `/tmp/ps-t5-red-*.log` and `/tmp/ps-t5-green-*.log`. All task servers stopped.

## Outcome

T5 implementation and local verification are complete. The full CI workflow and independent review are pending for the draft. No blocking product questions remain.
