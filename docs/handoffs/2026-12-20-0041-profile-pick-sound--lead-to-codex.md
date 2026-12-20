# Handoff: 0041 — Instrument picks change sound under a profile (lead → Codex)

- **Date:** 2026-12-20
- **Type:** quick
- **Ledger:** 0041 · **Spec:** [extension contract](../specs/0034-timed-harmony.md#profiles-and-teaching-ranges), "What sounds"
- **Branch:** orch/0041-profile-pick-sound · **Worktree:** created by T3
- **PR:** draft against main
- **Base commit:** a72f118e3dc183964a7a15ab96f74fd48a119ed2. Branch from the dispatch commit named in your brief.
- **Status:** closed · merged c4315f5

## Goal

With an accompaniment profile set, a reader who picks another instrument for the melody hears that instrument as well as seeing its notation, exactly as the same pick behaves with no profile. #110 changed notation only: PepperScore.tsx builds `displaySwitches` with the pick, while `audioView`, `soundParts` and the timeline use `partSwitches`. The human chose this on 2026-12-20.

## Files you own

packages/pepperscore/src/components/PepperScore.tsx, packages/pepperscore/src/lib/instrument-switch-state.ts and its test, validation/harmony-reader.{html,mjs}, packages/pepperscore/{README,CHANGELOG}.md, this handoff's ack and your return handoff. Nothing else. The 0036 reserved files stay untouched.

## Acceptance criteria

- [ ] With a profile active, an instrument pick on the profiled staff gives the same melody sound, pitches, octaves and schedule as the same pick with no profile. Compare the two directly, for a transposing and a non-transposing pick, on a concert and a B♭-written source.
- [ ] As written under a profile plays the source sound, even when a saved switch exists.
- [ ] Setting, changing or removing a profile, and changing only the level with no pick, leave melody sound and schedule unchanged.
- [ ] The sound of generated chords and bass, and sibling staves, are unaffected by a pick. The reference, its clef and key, chord labels and print already follow the pick and stay exactly as at the dispatch commit.
- [ ] The pick's sound ends when the pick does: changed profile, new arrangement, edition, revision or document, or reload. The whole saved parts record is unchanged throughout, including after an unload with a pick active.
- [ ] A pick during playback, under the native and the external clock, follows today's no-profile behaviour, with no extra attack. `onMixChange` and `onPlaybackEvents` report the picked instrument and schedule.
- [ ] A sound chosen in the Sound tab keeps today's behaviour. If it conflicts with a pick under a profile, follow what happens with no profile and say so in the return.
- [ ] No public type or export changes. No profile means output identical to the dispatch commit.

### Added after review round 1 (2026-12-20)

- [ ] One set of octave moves drives both the drawn and the sounding melody once an instrument is picked, so moves made or saved before the pick stay in both. The octave tool and Reset work from that set. This replaces the dispatch notation for that case only, where a pick dropped the moves from the score.
- [ ] A pick sounds at the range level shown on screen: the app's `rangeLevel`, or the reader's choice if they change it (human decision). With no pick, levels still don't change the sound.
- [ ] As-written octave pins that a transposition makes stale are removed from the session pick, as they are without a profile.

## Verify with

```bash
npm ci && npx playwright-core install chromium
npm run check && npm run build && npm run test:manifest
npm run test:harmony
npm run test:instrument-switch
npm run test:api
npm run test:clock-embed
npm run test:pepperscore
node validation/harmony-declarations.mjs   # task "none" against the dispatch commit, see its usage comment
git diff --check main...HEAD && git diff --stat main...HEAD
```

Write the pick comparison first and show it failing on the dispatch commit, then passing. GitHub CI covers the full validation suite. Rerun a timing-only miss alone when load drops, record every attempt, and never change a threshold.

---
## Receiver ack

I’ll make an explicit pick on the profiled melody staff sound and play like the same pick without a profile. As written will play the source, and the pick will expire with the session overlay. I’ll first reproduce the difference in the browser fixture, then verify the playback, notation and saved-state boundaries within the listed files. No open questions.
