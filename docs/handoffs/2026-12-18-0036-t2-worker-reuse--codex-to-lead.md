# 0036-t2 — Idle Verovio worker reuse (Codex to lead)

**Partial checkpoint, 2026-12-18.** Source and test authoring complete. T8 has heavy verification priority. Resume here after the lead releases heavy checks. No timing clearance, push or PR yet.

- Branch `orch/0036-t2-worker-reuse` in `/home/shaun/.t3/worktrees/ph-vexflow-view/t3-50d828e1-8aca8dd6dd7d0a9f`, port 5562
- [Dispatch and ack](2026-12-18-0036-t2-worker-reuse--lead-to-codex.md) · [Ledger](https://github.com/pepperhorn/ph-scoreview/blob/c1bd15523383e9dc3e64698a4e163acbec812feb/docs/wip/LEDGER.md) · [Approved spec](https://github.com/pepperhorn/ph-scoreview/blob/c1bd15523383e9dc3e64698a4e163acbec812feb/docs/specs/0036-component-load.md) · [Plan T2](https://github.com/pepperhorn/ph-scoreview/blob/c1bd15523383e9dc3e64698a4e163acbec812feb/docs/plans/0036-component-load.md)
- Lead dispatch `c1bd15523383e9dc3e64698a4e163acbec812feb`, plan blob `d98108e7f670d24ea73eec667cdf0bd9ec599a41`, acknowledgement `2ae317a57fc9967fdc31c974cc5be0b774ec5042`
- [T5 return](2026-12-18-0036-t5-paired-load--codex-to-lead.md) · [#105 approval](https://github.com/pepperhorn/ph-scoreview/pull/105#pullrequestreview-6396853487) and three green checks verified at `30d8008c9149fa49d85b59e982689cb202d6e27e`, remote `orch/0036-t5-paired-load`. This is the stacked base for review and the future draft PR. Recheck before pushing.
- Runtime and tests `9e6f451e29512cb1d01c5a2417adf81451cdf783`, focused checks on `ebe0730e4d83f1a7130f3ba48b47ec2882cd7de0`. Production on T5 matches `be623b34c9e15a7d02fa0966e394492ef8528411`.

## Goal and scope

Reduce keyed end time while protecting cold, same-instance, busy import and busy layout. Changes stay in packages/pepperscore/src/lib/verovio-runtime.ts and verovio-warmup.test.ts, validation/component-reuse* and these two handoffs. T5 runner and fixtures, worker, protocol, components, CSS, APIs, dependencies, 0034, consumers, CI and ledger untouched. S48 stays open. No merge, publication or deployment.

## Decisions made

- Warmup catches module rejection without a reply. Use the approved conservative fallback. Require a successful request with measured heap before reuse. An error other than supersession disqualifies the generation even after later success. Never retry an unproven takeover.
- Remove the channel immediately. Preserve outstanding requests in the busy check, including a cancelled reader's work. Track layout through the asynchronous baseline lookup and prevent late layout or restart from reviving disposed work. Only a compatible direct open can take an idle worker before its microtask. Recycle on last close after 32 takeovers.
- The separate browser fixture resolves the T5 host's React root import through a wrapper on both arms. It can replace a large score during a real Verovio import or render. It retains T5's clock, interaction, geometry and ink checks. An observer queued when the channel count reaches zero checks that terminate ran before the disposal microtask while the designated request was outstanding. Production StrictMode wrapping does not exercise React's development-only double effect. The unit tests exercise repeated close/open directly.
- The memory fixture uses 132 distinct documents, with post-GC page and dedicated-worker JS heaps at positions 1, 16 and 32 in four generations. It infers baseline counts from acknowledged imports and releases and records WASM size and peak per generation. Inspect matching positions and retained growth before accepting. These are proposed checks, with no browser results yet.
- GBrain context from `projects/scoreflow-music-reader` and `projects/scoreflow-music-reader/component-load-0036`. For the lead to promote if verified, the configure message cannot establish a healthy module load.

## Proof so far

No installs, builds, browser work or timed runs. Used the existing T5 checkout's Vitest 3.2.7 binary against this package with Node 26.12.0, one worker and cache disabled. TypeScript 5.9.3 diagnostics were limited to the two edited files with T5 module resolution. Repeat with local dependencies after clearance.

```text
vitest run --no-cache --maxWorkers=1 --minWorkers=1 src/lib/verovio-warmup.test.ts
Test Files  1 passed (1)
Tests  23 passed (23)
node --test validation/component-reuse-observe.test.mjs
tests 7, pass 7, fail 0
Focused TS diagnostics 0
node --check on all validation/component-reuse* files passed
git diff --check and pinned harness diff passed
```

Negative unit controls used a scratch archive of packages/pepperscore/src, its package.json and vitest.config.ts, with the same candidate tests and command above. Replacing just the runtime with T5 and selecting `-t 'reuses a proven idle'` failed at the immediate termination assertion, expected true to be false. Deleting both `if (!current()) return;` guards in the candidate runtime and selecting `-t 'ignores a stale'` failed both tests. The old reply resolved with `{wrong:true}` and the old error rejected the new request with `worker crashed`. The real browser broken-base proof is still required.

The 12 T5 harness source files have sorted SHA-256 digest `4a7cd9780d7a607c2a92511c4a75bec6393f5a39c3e6b924e5efd476ec579da1`, matching the T5 return. The git archive of those paths at the approved T5 SHA has SHA-256 `a36b99c2ec2f0867dab035eb691a49e8102286d28da6789ddca99c56a6cd8920`.

## Resume and verify

After heavy clearance, use a clean branch and persistent output outside git. Keep logs and strict failures. Run all dispatch checks, including T5 controls, before and after orch-deslop. Resolve browser fixture issues in owned files and repeat proof on the final commit. Proof must reject T5 specifically on idle reuse and pass the candidate with both busy checks on both arms. Review heap series, worker counts and final cleanup.

```sh
B=30d8008c9149fa49d85b59e982689cb202d6e27e
C=$(git rev-parse HEAD)
npm ci && npx playwright-core install chromium
npm run test -w pepperscore -- --run src/lib/verovio-warmup.test.ts
node --test validation/component-reuse-observe.test.mjs
npm run check && npm run build && npm run test:manifest && npm run test:validation
npm run test:embed && npm run test:clock-embed && npm run test:large
node validation/component-reuse.mjs proof "$B" "$C" > "$OUT/proof.json" 2> "$OUT/proof.log"
node validation/component-load.mjs lifecycle
node validation/component-load.mjs trace
node validation/component-load.mjs fade
```

Run `node validation/component-load.mjs MODE` separately for stale, seek, faint, covered and preload. Require exit 1 for the expected reason with zero trials. Preserve both arms' evidence. Check integration separately against current main per plan.

## Open gates

The lead must separately reserve exclusive timing. No earlier calibration is usable. In that window only, verify the pinned harness and follow the dispatch A/A and keyed screen commands, saving all output. Only after a fresh calibrated ten-round A/A and complete matching screen, run the additional paired protections with the same B, C and reports.

```sh
node validation/component-reuse.mjs busy "$B" "$C" "$OUT/aa.json" "$OUT/screen.json" > "$OUT/busy.json" 2> "$OUT/busy.log"
```

No performance result or 50% claim. Keep inconclusive windows and stop without pooling or selective retry. Complete this return with tested SHAs, evidence, cleanup and repeat verification before pushing only this branch and opening a stacked draft. No open product question.
