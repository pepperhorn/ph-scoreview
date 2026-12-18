# 0034-t3 — Part Roles in the reader, mixer, print and host clock

- 2026-12-18 · Dispatch closed · merged 887c337 · Kind arch · Risk high
- [Ledger 0034](../wip/LEDGER.md) · [AC3 and AC9](../specs/0034-timed-harmony.md) · [Part Roles R1–R4](../specs/0034-part-roles.md) · [Plan T3](../plans/0034-timed-harmony.md) approved blob a6956b4b88fe2d38e12ef570f0299b7386cc5798
- Verified base 5af217a7542d3787d747b18cffb58e7c1f6059e3 includes [#106](https://github.com/pepperhorn/ph-scoreview/pull/106) on main. Use the confirmed dispatch commit for the implementation base.
- Branch orch/0034-t3-reader-roles · T3 isolated worktree · port 5543 · draft PR against main

## Goal and context

Integrate the private resolver into the public reader as a single opt-in path for authored parts, individual staves, ensemble practice and requested generated backing. Read both specs and the [T8 return](2026-12-18-0034-t8-part-roles--codex-to-lead.md) after merge. GBrain projects/scoreflow-music-reader/timed-harmony-0034.

## Scope

Own only the approved plan T3 files, excluding the 0036 reservation (verovio-runtime.ts, verovio.worker.ts, verovio-protocol.ts, render.ts and adjacent tests). Short-circuit empty projections at reader and PDF boundaries before invoking fallback logic. If a reserved file is essential, report the smallest dependency before editing it. No consumer, file-state schema, dependency or catalogue changes. Do not implement T4–T7 or change motion. No merge, publishing or deployment.

## Acceptance criteria

- [ ] Apply the same T8 resolver to role-only and combined use. Expose validated MusicXML ID, staff and actual reader ID correspondence. Use actual onReady IDs for TAB. Test disabled and untagged parity, label cleanup across every surface, missing bindings and diagnostics. Generation is explicit and ambiguity suppresses duplicates.
- [ ] Meet AC3 and all integrated R1–R4 checks. Keep audio, cursor, mixer, screen, accessibility and print projections independent. Preserve held notes and mix through practice and view changes. Verify both clocks, no native audio on external clock, one attack per authored part, no mirrored TAB, silent references and independent guides. Include empty, reference-only and no-print projections.
- [ ] Keep projected changes out of automatic persistence and unload. Compare full saved parts records including instrument, visibility and volume with a tagged choir fixture. Preserve raw inference as baseline. Treat a saved value equal to raw inference as unchosen, preserve explicit picks, avoid persisting cleaned inference. Test unbound practice gain 30 survives exit while enabled and returns to saved baseline on disable.
- [ ] Supply one typed API proposal and compatibility evidence for separate human review before merge. Include public names, metadata wire format, identity, practice, controlled fields, precedence, diagnostics, gain and mute, generated bindings, event and mix callbacks, all twelve accompaniment profile IDs, proposed ukulele and piano LH limits, shape data and frame modes. Keep later implementation scope explicit. Include guide/reference practice exclusion and T8's rejected non-reference audible flag fallback as decisions for review. Document and test that printReferences:true can print a rejected reference hidden by saved settings. No public API approval is implied by dispatch.

## Verify with

Run npm ci and Chromium setup. Run node validation/harmony.mjs, npm run test:api, npm run test:clock-contract, npm run test:clock-embed, npm run test:playback-follow, npm run test:pdf and npm run test:harmony. Run npm run check && npm run build && npm run test:manifest && npm run test:validation. Repeat verification after orch-deslop. Keep thresholds unchanged.

In minimal and full chrome, select LH, seek, switch student and return while playing. Verify cursor, reference silence, gains, attack counts and host event changes. Inspect printed output for hidden printable and visible nonprinting staves. Reload with roles off after enabled unload. Cover changed key and edition. Record before/after proof. Required negative controls separately inject one extra mirrored TAB attack and leak a nonprinting staff into print. Each must fail the intended assertion then pass after restoration. Never commit fault injection.

## Open decisions and receiver ack

Commit acknowledgement first. Surface contract choices in the return, link tested code and evidence, and record gaps. The lead will obtain independent review and human API and merge approval separately.

## Receiver ack

I verified dispatch `cf962d1c846fd0b0b62a579d208cd699283390df`, its #106 ancestor and the approved plan blob. On `orch/0034-t3-reader-roles` I will integrate T8 once for opt-in authored and generated tracks, isolate the saved baseline, and test both clocks, practice, mixer, TAB, print and empty views. I will record both negative controls and repeat verification after cleanup. I will leave 0036, 0031, downstream work and consumers alone. The draft and return will present the full proposed contract for human review. API and merge approval remain open.

GBrain consulted at `projects/scoreflow-music-reader` and `projects/scoreflow-music-reader/timed-harmony-0034`.

## Lead closure · 2026-12-18

[PR #107](https://github.com/pepperhorn/ph-scoreview/pull/107) merged at 887c337 with human approval for the T3 contract. Independent post-merge validation passed all 31 suites. The [ledger](../wip/LEDGER.md#log) records the remote evidence and local timing misses. T4–T6 extension proposals remain separate.
