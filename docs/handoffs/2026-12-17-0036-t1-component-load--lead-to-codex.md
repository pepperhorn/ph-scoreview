# Handoff 0036-t1 — PepperScore component load baseline (lead → Codex)

- **Date** 2026-12-17 · **Type** dispatch · **Ledger** 0036 · **Status** closed · merged 7b70b5a
- [Spec](../specs/0036-component-load.md) · [Plan T1](../plans/0036-component-load.md)
- **Base commit** be623b34c9e15a7d02fa0966e394492ef8528411 · **Branch** orch/0036-t1-component-load · **Worktree** T3 · **Port** 5561 if needed · **PR** draft

## Goal

Establish the reproducible baseline and identify how to halve the median for each path. This task measures only. Return evidence to guide the next production dispatch.

## Context you need

GBrain projects/scoreflow-music-reader. First Songs supplies MusicXML text, chrome minimal, external clock, onSeek and onReady. On t3box the lead observed one-part XML shapes (measures / notes / harmonies) of 4/17/5, 8/47/25 with triplets, 16/47/25 in 6/8 and 17/98/32. Generate small original equivalents with distinct first-system pitches and bar counts or other robust identifiers. No consumer access needed. Include a rest and multi-system navigation. Keep default motion and transition. Test both song swaps and a changing React key.

## Scope

**Files you own** validation/component-load*, validation/fixtures/component-load/**, this acknowledgement and matching return handoff. Use existing build tools. No production edits, consumer edits, package metadata, public API, dependencies, CI changes, secrets, deployments, merges or publishing. Do not change 0034 files. Use a standalone production bundle, no Vite dev startup in samples.

## Acceptance criteria

- [ ] AC1–AC2 baseline. At least 20 measured desktop trials per path, balanced fixtures, phone smoke per path, raw compact data, medians, p95 and documented clocks. Keep all failures and outliers. Never report a target met on baseline alone.
- [ ] AC3. Measure through actual readable notation plus interaction. Verify expected pitch or note geometry, visible first system, settled fonts and layout, correct seek callback and host clock cursor. Record onReady and visibility milestones independently. Demonstrate fast wrong results fail.
- [ ] AC4–AC5 baseline. Trace startup and teardown, including keyed worker churn, import versus engraving worker, Verovio bytes, network and cold execution. Use separate diagnostic runs where tracing could skew measurements. Report hypotheses, confidence and concrete target files. Include first-load and switch budgets needed to reach 50%.

## Verify with

Run npm ci and npx playwright-core install chromium. Run npm run check, npm run build, npm run test:manifest, node validation/component-load.mjs, npm run test:clock-embed, npm run test:playback-follow and npm run test:validation. Confirm production source is identical to the base. Use separate negative controls for stale previous notation and broken seek, record expected failures then the restored candidate result. Run orch-deslop and repeat checks per skill. Include exact benchmark commands and evidence, environment and limitations. Record any load-sensitive misses and rerun without relaxing thresholds. Avoid concurrent benchmark runs.

## Known gotchas / decisions already made

The last reader currently tears down Verovio. Warmup already occurs on mount. Investigate both without changing them. Calls to preload before the timer are disallowed in primary trials. Keep all timing instrumentation local to the harness. If the browser cannot attribute a phase, report the boundary you measured.

## Open questions

None for baseline. Flag new dependencies or missing ownership before changing scope.

## Receiver ack

I will measure the built reader from in-memory XML through visible, stable, seekable notation and a host-driven cursor. I will separate cold, keyed and in-place trials, retain failures, test both negative controls, and trace worker costs separately. Only the assigned validation files and two handoffs will change. No production changes or target claim. GBrain context checked at projects/scoreflow-music-reader. No open questions.

## Return

Commit 2026-12-17-0036-t1-component-load--codex-to-lead.md with evidence per criterion, SHA, controls, limits and next-step proposals. Push only this branch and open a draft PR with links to spec, plan and both handoffs. Never merge or watch.
