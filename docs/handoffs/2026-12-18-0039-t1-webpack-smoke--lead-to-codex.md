# 0039-t1 — Correct #107 Webpack smoke host

Kind impl · Risk low · [Spec](../specs/0039-webpack-smoke.md) · [Plan](../plans/0039-webpack-smoke.md)
Existing branch orch/0034-t3-reader-roles, base a878dbada18d079b34df3b7edd06930a227da34d, [draft #107](https://github.com/pepperhorn/ph-scoreview/pull/107), port 5591. Follow the S55 approval recorded on main. Read main docs before switching in the prepared worktree. Keep acknowledgement and proof in the task response and PR comment for this existing-branch correction.

Own only scripts/pack-smoke.mjs. Pin webpack@5.113.0 in webpackHost and print the installed version from its temporary app before build. Explain the pin briefly. No other changes. Local base vs PR probes under ~/.cache/pepperscore/0034-webpack-Nfl61l9X show 5.114.0 breaks even plain React. Keep the PDF fault injection, thresholds and assertions unchanged. See GBrain projects/scoreflow-music-reader/timed-harmony-0034.

Verify AC1–2 with npm run check && npm run build && npm run test:manifest && npm run test:validation && npm run test:pack. Run orch-deslop within scope. Push the isolated commit to the existing branch after targeted pack verification to start CI, then complete verification and report final head, checks and limitations. No merge or release.
