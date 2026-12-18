# 0036 — Halve PepperScore component load time

- **Status** approved performance direction · **Ledger** 0036 · **Date** 2026-12-17
- **Author** PepperScore lead · [Measurement plan](../plans/0036-component-load.md)

## Problem

First Songs needs a shorter delay between requesting a score and being able to read and interact with it. A warm page can still incur renderer startup on a keyed remount. The host is being optimised independently.

## Goals

Reduce the median time to correct visible interactive notation by at least 50% against main be623b34c9e15a7d02fa0966e394492ef8528411. Evaluate cold first mount and subsequent different-song changes independently. Report keyed remounts and same-instance updates separately. No pooled result can mask a miss. Preserve p95, rendering, lifecycle, accessibility and sound.

## Non-goals

No consumer edits, network tuning on the host, API changes, new dependencies, CI budget relaxation, audio preloading, publishing, merge or deployment. Keep 0034's private harmony provider off for primary measurements. No changes to 0031.

## User-visible behaviour

A small MusicXML score in minimal chrome with an external clock opens directly to the requested readable system. A note can be clicked to seek and a host tick moves the cursor on the right score. No old score, partial placeholder, duplicate callback, incorrect font, stale audio or late layout jump may count as ready.

## Constraints

Use the same production build procedure, standalone browser harness, assets, viewport, default transition, motion policy, device and transport across revisions. Start with XML in memory and the host ready, before React mounts the component or supplies the next XML. Include any PepperScore-specific preload or import moved ahead of mount in a separate end-to-end clock starting before that work. Never hide preparation outside the measured interval. Report the component-only and end-to-end clocks. No host fetch, catalogue, routing or analytics in the component clock. No preloaded Verovio in cold samples. A diagnostic preload experiment cannot substitute for cold evidence.

## Approved experiment only — 2026-12-18

Only the T3 minimal-chrome candidate may differ from the default transition and motion policy above. Keep browser motion preferences identical. Immediate display once painting finishes replaces scale and fade in the actual reader. This approved treatment is compatible with AC5. Hiding an active reveal from the detector, exposing unfinished notation or counting incomplete painting remains forbidden. Remove the scale and fade on this path only. Keep the existing guard against showing unfinished notation. Full chrome, engraving-only readers and reduced-motion accessibility must retain their behaviour. No new option. This is the only permitted treatment difference. Do not override CSS in the harness or change the readiness endpoint. The original AC1–AC5, visibility and interaction checks, load limits, thresholds and controls apply. No shipping, merge, release or deployment of this experiment.

## Acceptance criteria

- [ ] AC1 — Repeatable harness, raw sample evidence and baseline on the pinned commit. Use small single-part scores representative of First Songs, including compound meter, harmony, rests, accidentals and multiple systems. Distinct fixtures and sequential changes to previously unseen XML prevent cache-only wins.
- [ ] AC2 — For each primary path (fresh process and page, same-page keyed replacement, same-instance update), candidate median ≤ 0.5 × baseline median, p95 no worse. Report milliseconds, sample count, failures, uncertainty and percent change by path and fixture. Report any missed target honestly. Use desktop 1280×820 and check phone 390×844 separately. Identify any phone regression.
- [ ] AC3 — Verify correct song identity, system and note geometry, visible unclipped notation, resolved fonts, no blocking overlay, stable layout over consecutive animation frames and working seek plus external cursor. Record onReady separately. Validate rapid A→B→C, interrupted mount, invalid input then recovery and simultaneous readers. Never count stale or failed trials as fast loads.
- [ ] AC4 — Measure worker and channel counts, fetches, module startup, import, engraving, paint and interactivity to the extent observable. Demonstrate teardown after last unmount, subscription cleanup, no cross-reader state, custom asset isolation, no persistent memory growth over repeated navigation and no native audio under external clock. Keep SSR, authored audio, disabled/default reader, large scores, print, TAB, playback follow and T1 proof intact.
- [ ] AC5 — Compare base and candidate with identical fixtures and harness in interleaved runs on a stable machine. Include median and nearest-rank p95, resource timings and raw trial data. No improvement claim from hiding the reveal, moving work before the clock, scoring only a cached song or suppressing correctness checks.

## Open questions

None for measuring. Select optimisation mechanisms from baseline evidence. Any worker lifetime or concurrency change requires independent plan review before implementation. Human approval is required before any merge.
