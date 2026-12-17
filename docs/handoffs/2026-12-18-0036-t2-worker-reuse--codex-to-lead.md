# 0036-t2 — Idle Verovio worker reuse (Codex to lead)

**Partial checkpoint, 2026-12-18.** Both full non-benchmark validations passed. The browser checks show keyed reuse, synchronous busy termination and final cleanup. Total post-GC page heap still trends upward. See the breakdown below. Waiting for the lead’s separate exclusive timing clearance. No paired run, push or PR.

- Branch `orch/0036-t2-worker-reuse` in `/home/shaun/.t3/worktrees/ph-vexflow-view/t3-50d828e1-8aca8dd6dd7d0a9f`, port 5562
- [Dispatch and ack](2026-12-18-0036-t2-worker-reuse--lead-to-codex.md) · [Ledger](https://github.com/pepperhorn/ph-scoreview/blob/c1bd15523383e9dc3e64698a4e163acbec812feb/docs/wip/LEDGER.md) · [Approved spec](https://github.com/pepperhorn/ph-scoreview/blob/c1bd15523383e9dc3e64698a4e163acbec812feb/docs/specs/0036-component-load.md) · [Plan T2](https://github.com/pepperhorn/ph-scoreview/blob/c1bd15523383e9dc3e64698a4e163acbec812feb/docs/plans/0036-component-load.md)
- Lead dispatch `c1bd15523383e9dc3e64698a4e163acbec812feb`, plan blob `d98108e7f670d24ea73eec667cdf0bd9ec599a41`, acknowledgement `2ae317a57fc9967fdc31c974cc5be0b774ec5042`
- [T5 return](2026-12-18-0036-t5-paired-load--codex-to-lead.md) · [#105 approval](https://github.com/pepperhorn/ph-scoreview/pull/105#pullrequestreview-6396853487) and three green checks verified at `30d8008c9149fa49d85b59e982689cb202d6e27e`, remote `orch/0036-t5-paired-load`. This is the stacked base for review and the future draft PR. Recheck before pushing.
- Production on T5 matches `be623b34c9e15a7d02fa0966e394492ef8528411`.

## Goal and scope

Reduce keyed end time while protecting cold, same-instance, busy import and busy layout. Changes stay in packages/pepperscore/src/lib/verovio-runtime.ts and verovio-warmup.test.ts, validation/component-reuse* and these two handoffs. T5 runner and fixtures, worker, protocol, components, CSS, APIs, dependencies, 0034, consumers, CI and ledger untouched. S48 stays open. No merge, publication or deployment.

## Decisions made

- Warmup catches module rejection without a reply. Use the approved conservative fallback. Require a successful request with measured heap before reuse. An error other than supersession disqualifies the generation even after later success. Never retry an unproven takeover.
- Remove the channel immediately. Preserve outstanding requests in the busy check, including a cancelled reader's work. Track layout through the asynchronous baseline lookup and prevent late layout or restart from reviving disposed work. Only a compatible direct open can take an idle worker before its microtask. Recycle on last close after 32 takeovers.
- The separate browser fixture resolves the T5 host's React root import through a wrapper on both arms. It can replace a large score during a real Verovio import or render. It retains T5's clock, interaction, geometry and ink checks. An observer queued when the channel count reaches zero checks that terminate ran before the disposal microtask while the designated request was outstanding. Production StrictMode wrapping does not exercise React's development-only double effect. The unit tests exercise repeated close/open directly.
- The memory fixture uses 198 distinct documents, with post-GC page and dedicated-worker JS heaps at positions 1, 16 and 32 in six generations. It infers baseline counts from acknowledged imports and releases and records WASM size and peak per generation.
- GBrain context from `projects/scoreflow-music-reader` and `projects/scoreflow-music-reader/component-load-0036`. For the lead to promote if verified, the configure message cannot establish a healthy module load.

## Proof of done

**Tested candidate** `716964f4fa48187028937107bae1c1f5beef20c4` against T5 above. OpenAI gpt-6.3-astra, WSL2, 12 available CPUs, Node 26.12.0, Chromium 153.0.8010.12, React 19.3.0 and Vite 8.3.1. The dispatch and earlier source checkpoint remain in branch history. Only the nine owned files changed in the stacked range.

**Evidence directory** `/home/shaun/.cache/pepperscore/0036/t2-checks-20261217T200548Z-SFmDRi8K`. All 160 entries passed `sha256sum -c SHA256SUMS`. The checksum file SHA-256 is `2ae99a6506b214db99509da082cb9286681cac195ce4e08c09d7f8e8bc54d67d`. The runs file records commands, UTC boundaries, load, revisions and exits. Stdout uses the .json suffix even for plain npm logs. Stderr uses .log. One-minute load at boundaries ranged from 1.73 to 22.32. These are functional runs under shared load. No threshold adjustments or performance estimates.

### Lifecycle and recovery — pass

- 24 focused tests passed on the final runtime, including failed configure and first-request module loads, URL changes before warming, A/B/C, 32 takeovers, busy close, cached-layout gaps, concurrent readers, error invalidation, heap threshold, crash and bounded retry. Seven observer tests rejected late termination and work which had already completed.
- Broken unit controls used a scratch archive of the candidate package src, package.json and vitest.config.ts. Run Vitest from that package with `run --no-cache --maxWorkers=1 --minWorkers=1 src/lib/verovio-warmup.test.ts`. Replacing only the runtime with T5 and selecting `-t 'reuses a proven idle'` failed at line 94, expected true to be false. Removing both `if (!current()) return;` guards from the candidate and selecting `-t 'ignores a stale'` failed both cases. The old reply supplied `{wrong:true}` and the old error rejected current work with `worker crashed`. See negative-base and negative-stale.
- Browser proof in B-proof2.json used identical observers on both builds. In the 1280×820 minimal reader, open Primer then key to Short, click the second note and tick the external clock. The harness checks title and measures, visible stable notation, correct seek, cursor, pixels and one subscription. T5 failed only the required idle assertion, moving from generation 1 to 2. The candidate stayed on generation 1. Same outcome with the StrictMode wrapper. Interrupt a 512-measure import and render separately. Both builds called terminate synchronously with the designated request still outstanding, then rendered the replacement in a new generation. Every page ended with zero browser workers, active workers, channels, subscriptions and audio contexts.
- The first proof on `4acaa176ad9b459b6160d0c9770c8967000995d9` saw one Playwright worker on each arm after the layout interruption despite synchronous termination. A-local-proof.json identified the late close as a Verovio target. The corrected fixture requires the original immediate termination check and waits for Chromium’s close event within the existing 15 s timeout before checking zero targets. Both archived proofs then passed.
- In a separate candidate archive with the same dist and the recorded strict-observe.mjs substituted for component-reuse-observe.mjs, `NODE_ENV=development node validation/component-reuse-browser.mjs proof` confirmed actual React effect replay. Initial StrictMode channel counts were 1,0,1. Replacement added 0,1,0,1, kept generation 2 and finished at zero. See dev-strict.json.
- Independent pinned traces recorded two Verovio workers on keyed T5 and one on keyed T2. Cold and same used one each on both. All ended at zero. Lifecycle passed interrupted mount, one invalid-input error then recovery, rapid changes, two readers, cursor on system 3 and only the two custom Verovio assets. Fade passed. Stale, seek, faint, covered and preload each exited 1 with zero completed trials for the intended reason on base, A and B.

### Retention — bounded worker state, total page plateau unproven

B-proof2.json contains 197 direct swaps across 198 distinct XML hashes and six worker targets. Each completed generation used 32 takeovers. Settled baselines never exceeded two, measured from acknowledged import and release messages. WASM remained 134,217,728 bytes per generation. At position 32, post-GC worker heap ranged from 9,350,048 to 9,352,100 bytes. Page heap rose from 5,208,652 to 5,929,596 bytes. V8 snapshot code grew by 676,212 bytes over those same endpoints. The last four snapshots each held 6,385 objects.

For the extended diagnostic, in a scratch archive of the tested candidate run npm ci and npm run build -w pepperscore, change only `const cycles = 6` to 15 in validation/component-reuse-browser.mjs, then run `node validation/component-reuse-browser.mjs memory`. The dist, bundle, delivered files and T5 source hashes matched B-proof2. All 495 documents were distinct. All 15 worker targets recycled or closed and the final counts were zero. Snapshots at position 32 always had one document, 1,278 DOM nodes and 189 listeners. Object count and size held at 6,385 and 178,004 bytes from generation 3 through 15. Worker heap stayed within a 3,036-byte band at that position. Post-GC page usage grew by 1,027,200 bytes from generation 1 to 15, while snapshot code grew by 949,272. Those measurements use different V8 accounting. They support bounded reader objects and worker retention but cannot rule out continuing total page growth. Review this limit before acceptance. Full position 1, 16 and 32 series are in extended-memory.json.

### Verification and integration

- Before orch-deslop, setup, check, build and manifest ran on 4acaa176. The full suite passed on `1fb62d3a316047098668a45ee9ffd9dceca5229c` with 733 PepperScore and 295 editor tests. The longer proof and pinned controls passed on `8a83a43744dc5869bc119d87fa7b50f5cc8afffa`. Changes between these revisions affected only the reuse browser fixture.
- Orch-deslop replaced manual browser close timers with an event wait and consolidated memory checkpoints. Review also found a second failed baseline import could consume the layout retry. Restricted that retry to layouts and added the regression test. Repeated setup, focused checks, build, manifest, local proof and full validation on 8a83a437 plus cleanup.patch. Verified that patch byte for byte against the resulting 716964f commit, then repeated archived proof, controls, trace, lifecycle and broken unit controls. Both full suite invocations passed uninterrupted. Both logged 28 Adobe-Identity-H warnings from PDF tools. Large PDF timer gaps were 221 and 198 ms.
- The full suite includes test:embed, test:clock-embed and test:large. Standalone checks also ran in separate scratch archives of main `28b5764f86f58063ab1e4f0b0f06a9a06604aa29` and that main with just the two T2 package files plus validation harnesses overlaid from 716964f. Later main `ce161c6e3b7920fb60d4756e29317f71f9c2910c` differed only in docs. Both passed install, check, build, focused unit, manifest, harmony, embed, clock-embed and large. Only stock main needed a retry. Its first harmony missing-pack test captured 10,769 of 11,025 samples, under the 98% requirement. The unchanged retry passed, and combined harmony and keyed proof passed first try. Preserve S48.

```text
0 errors, 0 warnings, 0 hints
Demo build uses the library dist (worker chunks and Verovio files match) and ships its notices
GM manifest: 128 local packs, 16 icons and playable voices verified.
Tests  734 passed (734)
Tests  295 passed (295)
chromium: playback highlight in the next, undrawn system 62 ms after its bar began
Layout validation passed (chromium)
tab-bake: all 784 checks passed
```

### Provenance

| SHA-256 | Digest |
|---|---|
| B-proof2.json | `4f007a918206e0930678aae05c8710a36272b6e01529269109fbb7d89e247e50` |
| extended-memory.json | `a988c9952baaa7d53887f0c169786b878e76d80a9f95fd2c7ce419283892a632` |
| 12 pinned T5 files | `4a7cd9780d7a607c2a92511c4a75bec6393f5a39c3e6b924e5efd476ec579da1` |
| Approved T5 source archive | `a36b99c2ec2f0867dab035eb691a49e8102286d28da6789ddca99c56a6cd8920` |
| T2 observer files | `59738868b314908a105ac795354fc84a971d5e02919fe66092aa241a0739399f` |
| Candidate dist | `56526385924826153506cb5370a87318278720cb5764cf28d64cc8584cb77156` |

## Verify with

Use a clean checkout, separate output directory and serial commands. Record the full base and candidate SHAs. Recheck the remote tip and pinned harness before timing.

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

## Open gates — performance not run

The lead must separately reserve exclusive timing. No earlier calibration is usable. In that window only, verify the pinned harness and follow the dispatch A/A and keyed screen commands, saving all output. Only after a fresh calibrated ten-round A/A and complete matching screen, run the additional paired protections with the same B, C and reports.

```sh
node validation/component-reuse.mjs busy "$B" "$C" "$OUT/aa.json" "$OUT/screen.json" > "$OUT/busy.json" 2> "$OUT/busy.log"
```

No performance result or 50% claim. Keep inconclusive windows and stop without pooling or selective retry. Add timing disposition and remaining memory limits to this return before pushing only this branch and opening a stacked draft against T5. No open product question.
