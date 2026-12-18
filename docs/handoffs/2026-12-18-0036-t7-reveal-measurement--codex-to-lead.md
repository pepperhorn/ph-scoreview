# 0036 T7 — Local reveal measurement checkpoint

2026-12-18 · Partial return · [Dispatch and acknowledgement](2026-12-18-0036-t7-reveal-measurement--lead-to-codex.md)

The local tooling is ready for independent review. Heavy validation and fresh calibration remain pending. No speed or browser result.

- Branch `orch/0036-t7-reveal-measurement` in `/home/shaun/.t3/worktrees/ph-vexflow-view/t3-1280305c-76ac923daaaa5c52`. Local only. No tag, PR, merge, release or deployment.
- Corrected T6 base `8e7b5a2babf91b8c53642aea3ca4d1afee1196fb`. Its sole change from `6ff00d9` is `scripts/pack-smoke.mjs`. Production inputs, the original load controls, pair runner and statistics match T5 `30d8008c9149fa49d85b59e982689cb202d6e27e`.
- Read ledger 0036, [spec](../specs/0036-component-load.md) and [plan T7](../plans/0036-component-load.md) using `git show 6b145f42098e8c397bf7fbb2d9096ed2770c6ccf:<path>`. That local docs revision governs this stack. Plan blob `83f796e15cc89e53c432c1bc6bb66792dffb5549`.
- Ack `68b7dc51856110e476195629cc6f5dca2fc37554`, tooling `971e42fc2195fc848c665439a41e989db58c1266`. Review the branch tip including this return. Resolve the tip once and retain that SHA for the lead's tag and A/A.

## Goal and scope

Permit the minimal-reader reveal comparison and protect busy import and render replacement. Changes are confined to `validation/component-pair-window.mjs`, `validation/component-pair.test.mjs`, `validation/component-reuse*` and the two T7 handoffs. Reader, worker, CSS, APIs, dependencies, CI, thresholds, clocks, negative controls and ledger stay unchanged.

## Decisions made

- The two new inputs must change together. Their order is immaterial. Existing worker and render comparisons remain available separately.
- Copied the five busy harness files from `350fa77a009f8113c192cb92065578c8b43967b1`. The browser, root, observer and observer tests are byte-identical. The entry point rejects idle proof because stock has no worker reuse. A separate pin helper and its offline tests keep the browser code unchanged.
- Busy resolves the exact local tag through `show-ref --verify` and peels its object to a commit. A/A must name that base for both builds and harness. The keyed screen must name the same base and the clean candidate HEAD as B and harness. Both harness file sets must match across the revisions. Busy checks the actual source archives against the recorded screen, replays both reports, and requires the exact reveal delta. The browser report checks, busy collection and statistical assessment match the pinned T2 functions byte for byte. The keyed screen and busy guard keep separate decisions.
- GBrain context from `projects/scoreflow-music-reader` and `projects/scoreflow-music-reader/component-load-0036`. The lead owns write-back. No ABC impact or ADR proposed.

## Offline proof

Node v26.12.0. All 29 tests passed on the first serial run. During orch-deslop I shortened the reveal test name and added a direct stale screen asset refusal alongside the A/A mismatch. The second pass used the exact files in the tooling commit.

```bash
for file in validation/component-pair{.test,-window}.mjs validation/component-reuse*.{js,mjs}; do node --check "$file" || exit 1; done
nice -n 10 node --test --test-concurrency=1 validation/component-{reuse*,load-calibration,pair}.test.mjs
git diff --check 8e7b5a2b...HEAD
git diff --stat 8e7b5a2b...HEAD
git diff --exit-code 350fa77a HEAD -- validation/component-reuse-{browser.mjs,observe.mjs,observe.test.mjs,root.js}
```

```text
All nine syntax checks passed
ℹ tests 29
ℹ suites 0
ℹ pass 29
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 161849.253307
```

- Both input orders passed. Singletons, unapproved extras, mixed worker changes, stale assets, bad loads, failed attempts and sham gains were rejected. The original seven observer tests distinguish immediate, late and already-completed requests and check generation state.
- Simulated tag and revision mismatches, a dirty checkout, stale change list, worker-only screen and idle proof were rejected. With the real tag absent, the busy preflight at the old T5 base exited 1 with status `invalid`, zero builds and zero pairs. No tag was created.
- File digests using the runner's sorted path and SHA-256 pairs are `9115f3ad3f9df4cecc83098d2c63d22a48ab03d74ea0c88b8ba1cdb63d903070` for the 12 paired harness files and `b4714e3a992d339621a0d16263ab95579da83a7f4b5877635cd4ec19a7e46c2f` for the seven observer overlay files. These are source digests only.

## Remaining gates

No open implementation questions. After 0039 validation and lead clearance, run `npm run check && npm run build && npm run test:manifest && npm run test:validation && npm run test:pack`. Run the original stale, seek, faint, covered and preload controls with browser clearance. None ran during this offline task.

The lead creates `0036-t7-calibrated-base` at the independently reviewed local T7 SHA. Only in a reserved window, run one fresh ten-round A/A from that clean SHA. Save all attempts, failures, environment and hashes in a new persistent evidence directory. Stop on invalidation. No reuse or selective retries. T3 depends on a calibrated result and its own independent review before screening.
