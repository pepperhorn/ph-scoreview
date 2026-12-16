# 0032 — Follow playback by system

- **Status:** approved for review and merge by user request, 2026-12-16
- **Ledger:** 0032 · **Plan:** [0032](../plans/0032-playback-follow.md)

## Problem
Melody Book has to watch internal DOM classes to reveal the next system. The reader can follow its own viewport, but a natural-height score may sit inside a scrolling ancestor. A late turn leaves little time to read ahead.

## Goals
Keep the current system and one full system ahead visible when space permits, with smooth, interruptible movement driven by either clock.

## Non-goals
No expression, rest cursor, audio, host application, release or deployment changes. Keep the host workaround until separately verified.

## User-visible behaviour
Follow by default. Allow hosts to set playbackFollow to false, or supply a container and fixed top and bottom insets in CSS pixels. Keep system bounds internal. Retain horizontal Endless follow and manual paging.

## Constraints
Use actual system geometry, including placeholders. One controller owns vertical movement. Respect reduced motion and manual interaction.

## Acceptance criteria
- [ ] AC1 — From the end, starting at the opening returns to readable notation. Follow by system without bouncing on notes or unnecessarily moving the last line. Prioritise the current system on short screens.
- [ ] AC2 — External and native playback work without a host workaround. Disabled follow leaves the view alone. A supplied scrolling ancestor moves without competing internal movement.
- [ ] AC3 — Cancel obsolete motion on pause, stop, restart, seek, resize and replacement. Wheel and touch override follow until inactivity. Reduced motion jumps directly.
- [ ] AC4 — Chromium checks cover 1280×820, 390×844 and short landscape, multiple line breaks, a half rest, and existing paging and clock behaviour.

## Open questions
None. Live consumer integration and physical touch testing remain separate.
