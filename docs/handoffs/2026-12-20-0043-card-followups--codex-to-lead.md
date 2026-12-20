# Return handoff — 0043 chord card and pick follow-ups (Codex → lead)

- **Date:** 2026-12-20
- **Ledger:** 0043 · **Branch:** `orch/0043-card-followups`
- **Dispatch:** [brief and acknowledgement](2026-12-20-0043-card-followups--lead-to-codex.md) · **Spec:** [0034](../specs/0034-timed-harmony.md)
- **Base:** `f079e34821e8931e6a2179e1fe49b1efbc7f896d`
- **Implementation:** `c2b61057134fb1eaf5e092e9b64ef9c02c462c05`
- **Outcome:** done
- **PR:** [#113](https://github.com/pepperhorn/ph-scoreview/pull/113), draft against `main`.

## Proof of done

The Chromium reader fixture ran at 1280 × 820 on port 5630. The dispatch comparison used the same regression tests patched onto the disposable base checkout. The declaration comparison used the base build made before that patch.

| Check | Dispatch | Candidate |
| --- | --- | --- |
| Unreadable bundle | The throwing proxy raised `Unreadable shape bundle` in `cardResolver` and unmounted the reader. Three of four focused unit cases threw. The top-level getter already rejected cleanly. | All four unit cases reject with `Rejected shape bundle`. In Chromium, the reader showed the song-level status and started native flute playback after rejection. |
| Live status | The empty status locator returned zero elements. | Full and minimal each kept one `role="status"` node while its text changed from empty to `Shape unavailable for C` and back. The score viewport bounds matched with the empty region and with `chordVoice` omitted. |
| S63 | After picking Trombone and pinning note 1, the host’s Beginner → Advanced → Beginner round trip ended on drawn F5 and scheduled MIDI 77 with a profile. The ordinary switch ended on F4 and MIDI 65. | Both paths ended on F4 G4 A4 D5 and MIDI 65 67 69 74. The profiled parts record matched its initial value. Each host range change produced one redraw. |
| Producer rules | The parser and card validator already applied the rules. | The README specifies the MusicXML mode and fifths behavior and says to omit a published card with a finger on a muted string and report the gap. See `musicxml-source.ts:434–437` and `cards.ts:95–100`. |
| Public declarations and defaults | Separate baseline build from the dispatch commit. | All 438 reachable declarations matched with allowlist `none`. The Chromium omitted-profile and omitted-chord-voice captures matched byte for byte for engraving, key signatures, PDF content, mix, playback schedule, sampled attacks and saved parts. |

## Decisions made

- Unreadable bundles reuse the existing `Rejected shape bundle` reason. The guard covers the host object and nested lists while the reader snapshots their values.
- Use the same stale-pin cleanup for a host fit change as for a transpose. The session pick updates only when cleanup removes a pin.
- Keep the status node in the accessibility tree while it is empty and take it out of the layout flow. The visible badge keeps its styling.
- The Chromium bundle fixture disables React’s development timing profiler for its page. The first candidate attempt reached the rejection status, but React’s post-render prop inspection then raised its own proxy error. The repeated dispatch run still failed inside the reader and the candidate passed without page errors. Unit tests also cover revoked proxies and getter inputs.

## Verification

All handoff checks passed after the orch-deslop wording pass.

```text
npm ci && npx playwright-core install chromium — exit 0
npm run check — Astro reported 0 errors, 0 warnings, 0 hints
npm run build — demo library worker chunks, Verovio files and notices match
npm run test:manifest
GM manifest: 128 local packs, 16 icons and playable voices verified.
Sound packs: complete pack.json, generated core (19 FluidR3 sounds) and versions passed
npm run test:pepperscore (4 workers)
Test Files  25 passed (25)
Tests  830 passed (830)
npm run test:harmony
Chromium 153.0.8010.12
An unreadable bundle is rejected and the native player starts the melody.
Both chromes retain an empty live region without shifting the score when there is no message.
Both chromes, native sample programs, shared gain, seek, mute and isolated voice failures passed.
Changing voice, bundle or capo during a stalled nylon pack load retired the stale attack.
npm run test:instrument-switch
Instrument switch: octave tool (select, Shift/second-click passage, phrase, 8va/8vb, out of range, auto-fit kept as written, reset, Escape, focus, saved, hidden, embed menu and compact entry) passed
Instrument switch: chunked reader render moves tied notes across chunk boundaries; caches keyed by the spec passed
npm run test:api
API: chrome presets, control overrides, settings mapping, exported host-hook types, click hit testing and no page URL reads passed
npm run test:css
CSS scope: every rule under .pepperscore, no page selectors, viewport units, fixed positions or generic names
node validation/harmony-declarations.mjs BASE_DIST CANDIDATE_DIST none
Public declarations match in both directions with allowlist none. { index: 57, audio: 23, instruments: 28 } 438 reachable declarations.
git diff --check main...HEAD — exit 0
```

| Attempt | Result |
| --- | --- |
| Setup and separate dispatch build | Candidate and dispatch `npm ci`, Chromium install, and dispatch `npm run build` passed. |
| Dispatch regressions | The focused unit run had 3 expected failures and 1 pass. Both Chromium runs reproduced all 3 regressions, before and after the fixture isolated React's profiler. |
| Focused candidate | The first run passed status and S63. React's development profiler raised a separate error for the proxy after the reader showed its rejection status. The second run passed all 3 checks. |
| Candidate verification | Check, build, manifest, 830 unit tests, instrument-switch, API, CSS, declaration gate and default parity passed. The first harmony run timed out waiting for a PDF download. |
| Isolated harmony | The second harmony attempt passed the PDF and the full suite. |
| After orch-deslop | Clarified two playback descriptions. All handoff verification commands passed again. |

The local browser runner used a temporary port override to bind to `0.0.0.0:5630`. Suites ran sequentially. No test threshold changed.


The browser tests checked the live region’s DOM behavior and sampled the native player’s scheduled attacks. Screen-reader announcements and physical audio were outside these checks. GitHub CI runs the full validation suite.

`git diff --check main...HEAD` passed. The branch diff contains only owned files, including both handoffs. The four reserved renderer files were untouched.

## Context

Follow-ups from [#112](https://github.com/pepperhorn/ph-scoreview/pull/112#pullrequestreview-6429132944) and [#111 round 2](https://github.com/pepperhorn/ph-scoreview/pull/111#pullrequestreview-6428904401). GBrain project context came from `projects/scoreflow-music-reader`.
