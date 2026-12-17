# Handoff 0034-t2 — Harmony timing, piano voicing and transport lifecycle (lead → Codex)

- **Date** 2026-12-17 · **Type** dispatch · **Status** closed · **Ledger** 0034
- [Spec AC2, AC5 and AC8](../specs/0034-timed-harmony.md) · [Plan T2](../plans/0034-timed-harmony.md) · [Intake](2026-12-17-0034-first-songs--firstsongs-to-lead.md) · [T1 proof](2026-12-17-0034-t1-held-harmony--codex-to-lead.md)
- **Base commit** 79d9f4d888082de403873f69f25b6f415dd5bdf1 · **Branch** orch/0034-t2-harmony-timing · **Worktree** created by T3 · **Port** 5542 · **PR** draft when ready

## Goal

Extend T1's private implementation through changes of score time, complete piano harmony and transport recovery. Preserve authored melody, independent bass, silent reference timing and the default reader. Use one source for the written change and its performance visits.

## Context you need

T1 merged via [#102](https://github.com/pepperhorn/ph-scoreview/pull/102) at bf0ff064ac2dca49130790832dc66789e6411327. Read its [review](https://github.com/pepperhorn/ph-scoreview/pull/102#pullrequestreview-6387137828) and the approved plan's verification risks. GBrain projects/scoreflow-music-reader/timed-harmony-0034. Only T2 is authorised. T8 will implement [Part Roles](../specs/0034-part-roles.md) after T2.

## Scope

**Files you own** under packages/pepperscore/src are lib/harmony/**, lib/notation/**, lib/playback/**, lib/{score,import,import.worker,import-protocol,render,sounds,sound-players,fluid-player,audio-engine,verovio-runtime,verovio.worker,verovio-protocol,sf2-player,spelling,transpose}.ts and components/PepperScore.tsx. Also validation/harmony* and the T2 dispatch acknowledgement and return handoff. Extend the existing test:harmony entry. No package entry, dependencies, CI workflow, saved schema, consumer, 0031 or public API changes. No publishing, deployment or merge.

## Acceptance criteria

- [ ] AC2. Carry signed MusicXML offsets across actual bar boundaries including pickup lengths before projection (S46). Test both directions, changes of divisions, backups, forwards, rests, tuplets, empty bars, silence, repeated symbols, ties, repeats and endings. Keep rational positions through roadmap expansion. Use tempo changes and speed correctly. No lost, doubled or stale attacks. Eliminate the Map.groupBy compatibility risk in backing.ts (S47) using supported grouping.
- [ ] AC2. Seek into a hold restores each active voice once for only its remaining span. Backward host seeks and written repeats release previous visits. Invalidate stale async work on pause, stop, seek, reload and key changes. External clock never starts native audio. One missing backing pack reports the affected role internally and leaves melody and surviving roles audible.
- [ ] Piano AC5 and timing AC8. Retain T1 fixture registers C4 E4 G4 over C2 and G3 B3 D4 F4 over G2. Use root-position closed piano stacks where possible and separate root or slash acoustic bass. For the private fixture use G3–F♯4 for ordinary piano roots and C2–B2 for the bass line. Preserve F/C with C below F and A, F/G with independent G bass and no invented chord tone. Keep spelling, alterations, sevenths, sixths, suspensions, diminished and minor qualities. Diagnose unsupported harmonies instead of silently simplifying them. Do not infer future LH instructional limits from these fixtures.
- [ ] Use small deterministic examples for the relevant timing and piano cases in the intake, including equivalent Three Blind Mice pulses, Happy Birthday pickup and slash, Saints Fm6 C/G F/G and Danny Boy mid-bar B diminished. Preserve T1's eight-second output, cursor and no-retrigger checks. No public contract changes.

## Verify with

In the isolated checkout run npm ci and npx playwright-core install chromium. Build the base first and keep declaration snapshots outside the checkout. Compare reachable reader and audio declarations and exported types after the candidate build as in T1.

**Broken control required before merge** Temporarily disable cancellation in the test setup or local implementation. Run npm run test:harmony with a deliberately delayed backing load. Require a stale attack after stop to fail the intended assertion. Restore cancellation, rerun and record both results. Never commit fault injection.

**Candidate required before merge** Run npm run check && npm run build && npm run test:manifest && npm run test:validation. Also run npm run test:harmony && npm run test:api && npm run test:clock && npm run test:audio && npm run test:transpose. Exercise the tracked validation host in Chromium. Compare expected pitches, rational positions, timestamps, visit counts and actual release output. Seek across tempo and repeat boundaries, stop while loading and fail one pack while measuring surviving audio. Include observational evidence of cursor and reference alignment. Repeat verification following orch-deslop.

## Known gotchas / decisions already made

S48 stays open. A strict large-score run intermittently missed a playback highlight under load. Keep the original thresholds. If it recurs, retain logs and compare the same fixture on base. Report any repeatable regression separately. No unrelated follow rewrite. Roles, public options, profile fitting and guitar frames belong to later tasks.

## Open questions

None for T2. Report gaps with concrete evidence if work exceeds task ownership.

## Receiver ack

Accepted 0034-t2 on `orch/0034-t2-harmony-timing` from dispatch commit `5909e12`. I will carry exact written harmony positions into performance visits, complete piano voicings and independent bass, and verify cancellation, remaining holds, failed pack isolation and cursor alignment in the tracked reader host. I will compare the built reader and audio contracts, run the delayed-load broken control, and repeat verification after orch-deslop. S48 and 0035 retain their existing thresholds and scope. No open questions.

GBrain context — `projects/scoreflow-music-reader` and `projects/scoreflow-music-reader/timed-harmony-0034`.

## Return

Commit 2026-12-17-0034-t2-harmony-timing--codex-to-lead.md with proof per criterion, environment, SHA, negative and passing controls, scope audit, decisions, limitations and ABC impact. Push only the task branch. Open a draft PR to main with links to the spec, plan and both handoffs plus evidence. Never watch or merge.
