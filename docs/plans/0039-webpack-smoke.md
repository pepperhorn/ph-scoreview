# 0039 — Webpack host pin

[Approved scope](../specs/0039-webpack-smoke.md). Two serial corrections to existing PRs. The human authorised the test change on both and conditional merge of #107 only. Keep the fix in its own commit on each existing PR branch. No third PR or main code push.

| Task | Depends on | Owns | Acceptance | Verify |
|---|---|---|---|---|
| T1 impl low | approved #107 code a878dba | scripts/pack-smoke.mjs on orch/0034-t3-reader-roles | AC1–2 on #107 | npm run check, build, test:manifest, test:validation and test:pack, fresh CI and independent final review |
| T2 impl low | T1 script commit | same path on orch/0036-t6-render-profile at 6ff00d9 | identical blob and AC1–2 on #108 | same checks on #108 and independent final review |

Use separate prepared checkouts. Keep task records on main and send results to lead without adding files to either reviewed feature diff. On head drift stop and report. Lead verifies #107 combined tree before merge. No #108 merge.
