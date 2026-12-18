# 0039-t2 — Carry the approved Webpack smoke fix to #108

Kind impl · Risk low · [Spec](../specs/0039-webpack-smoke.md) · [Plan](../plans/0039-webpack-smoke.md)

Existing branch orch/0036-t6-render-profile, base 6ff00d9267d841924a3a50024089047edeb5e4b2, [draft #108](https://github.com/pepperhorn/ph-scoreview/pull/108), port 5592. Check main ledger and supplied T1 commit before starting. Use the existing T6 checkout for this correction. Acknowledge and return in the response and PR comment. No added handoff files in the feature diff.

Only scripts/pack-smoke.mjs. Verify T1 changed only that path from a878dba and the prior script blobs match. Cherry-pick that one commit, confirm identical final blob, preserve the T5 base and reviewed profiler. Do not include #107 production changes. Keep assertions, timeouts and dependency files unchanged.

Verify AC1–2 with npm run check && npm run build && npm run test:manifest && npm run test:validation && npm run test:pack. Push the isolated commit after targeted pack proof to start CI. Report actual versions, verification and final SHA. No timed runs, merge, release or motion changes. GBrain projects/scoreflow-music-reader/component-load-0036.
