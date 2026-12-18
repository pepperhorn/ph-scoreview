# 0036-t7 — Prepare local immediate-reveal measurement

Kind perf · Risk low · Proposed local branch orch/0036-t7-reveal-measurement · port 5567
[Plan](../plans/0036-component-load.md) and [spec](../specs/0036-component-load.md) approved in fb46231137ba31ae3fe42bca7d05d6ff989ee5a8. Preparation only until lead confirms green #108 at 8e7b5a2babf91b8c53642aea3ca4d1afee1196fb and dispatches. Read via git show from the supplied local docs commit. GBrain projects/scoreflow-music-reader/component-load-0036.

## Goal and ownership

Start at the exact corrected T6 SHA in the prepared checkout. Verify diff from 6ff00d9 contains only scripts/pack-smoke.mjs. No parent production changes. Keep a named local ref. Own validation/component-pair-window.mjs, validation/component-pair.test.mjs, validation/component-reuse* and local T7 handoffs. No public API, reader, CI or dependency edits. No push, PR, merge or deployment. Record ack and proof locally. No benchmark collection until independent review and explicit lead clearance.

## Acceptance and verification

- Keep existing comparisons. Accept the proposed treatment files only as the exact pair specified in T7. Test both orders, singleton, extra, mixed and unrelated names. Reject every unapproved change.
- Copy only the specified busy harness files from 350fa77a009f8113c192cb92065578c8b43967b1. Require the exact lead-created local tag 0036-t7-calibrated-base for busy mode, refusing absent or incorrect pins. Match calibration and screen revisions and preserve all input, termination and observer checks. Keep proof mode pinned to its original base or refuse it explicitly. No worker reuse code.
- Verify syntax, focused Node tests including wrong pins, stale assets and original controls. Run npm run check && npm run build && npm run test:manifest && npm run test:validation && npm run test:pack after heavy-test clearance. Preserve thresholds and all original negative controls. Use orch-deslop within ownership. Report exact SHA and ready-for-review proof before A/A.
- Only after review and a reserved window, run one fresh ten-round A/A from the clean reviewed T7 SHA. Keep all evidence and hashes in a fresh persistent cache directory. No old calibration or selective reruns. Stop on invalidation and preserve diagnostics.

## Downstream safeguards

One independent T3 review before screening must cover the candidate used for all timed commands. Keep HEAD clean at that reviewed SHA and return evidence separately until collection ends. Exercise minimal paintTransition none on first paint and in-place swaps, preview zoom, settings delay and paging. Run Firefox and WebKit locally. Report any launch blockers for T4 instead of substituting Chromium. The only authorised treatment is a local minimal-reader experiment.

## Receiver ack

I started orch/0036-t7-reveal-measurement on 8e7b5a2babf91b8c53642aea3ca4d1afee1196fb. Only scripts/pack-smoke.mjs changed from 6ff00d9. Stock T5 production inputs are unchanged. I read the dispatch, spec and plan at 6b145f42098e8c397bf7fbb2d9096ed2770c6ccf, plan blob 83f796e15cc89e53c432c1bc6bb66792dffb5549, and GBrain projects/scoreflow-music-reader/component-load-0036.

I will allow only the two reveal files together alongside existing comparisons and port the pinned validation/component-reuse* harness for the busy guard. I will verify the local tag and both reports against the measured arms and exercise refusals offline. This checkpoint covers only owned files, syntax and focused Node tests. Heavy checks await lead clearance after 0039. The lead owns tagging. No browser, timing, reader edits, publication or delegation. No open questions.
