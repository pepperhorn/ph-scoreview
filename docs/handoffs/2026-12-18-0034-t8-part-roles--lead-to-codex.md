# 0034-t8 — Part Roles v1 import and resolution

- 2026-12-18 · Dispatch closed · Kind arch · Risk high
- [Ledger 0034](../wip/LEDGER.md) · [Timed harmony AC9](../specs/0034-timed-harmony.md) · [Roles R1–R4](../specs/0034-part-roles.md) · [Plan T8](../plans/0034-timed-harmony.md) approved blob `a6956b4b88fe2d38e12ef570f0299b7386cc5798`
- Branch `orch/0034-t8-part-roles` · isolated T3 checkout · port 5548 · draft PR against main
- Verified main base `daa6a0ad824ba3b1d41f82cfa9e185e09dcf8171` includes [T2](https://github.com/pepperhorn/ph-scoreview/pull/103) reviewed at `5824baee2cc5ce8f77ea94e23ad04f1499b7ca9a` in main. Use the confirmed dispatch commit as branch base.

## Goal

Implement the private, opt-in MusicXML role decoder and resolver for authored parts, individual staves and generated backing. Prove the contract through direct and worker imports and pure resolution. Public options, persistence, UI, audio integration and print integration belong to T3 after human API approval.

## Context and scope

Read the [roles contract](../specs/0034-part-roles.md), [intake](2026-12-17-0034-first-songs--firstsongs-to-lead.md), [T2 return](2026-12-17-0034-t2-harmony-timing--codex-to-lead.md), approved plan including temporary reservation, and GBrain projects/scoreflow-music-reader/timed-harmony-0034. T2 includes reviewed measure seek and forward skip fixes. Keep S48–S50 separate.

Own T8 paths per plan, limited to what the resolver and tests require. Prefer packages/pepperscore/src/lib/part-roles/**, notation/**, import.ts, import.worker.ts, import-protocol.ts, validation/harmony* and validation/fixtures/harmony/**. Do not edit verovio-runtime.ts, verovio.worker.ts, verovio-protocol.ts, render.ts or adjacent tests reserved for 0036. No public exports, frozen parser oracle, saved schema, consumer edits, dependencies, production flags, release or merge.

## Acceptance criteria

- [ ] R1 and R2 in full. Keep original XML, raw names, original inferred instrument and legacy Score intact. Carry source mapping and metadata separately through real workers. Match MusicXML IDs and one-based staff numbers to actual reader IDs, including hyphenated IDs. Never guess from labels or split reader IDs. Disabled and unbound behaviour stays unchanged.
- [ ] Use the single versioned validator, decoded duplicate-key detection, own-key checks, ordered field precedence, clean-label inference and diagnostics in the spec. Preserve explicit false and zero. Cover conflicting markers, invalid host over valid embedded reference, metadata loss, MXL, timewise, choir, split staves, unsupported formats and standard visibility or sound hints.
- [ ] Resolve R3–R4 ownership, cursor, practice and mix as pure projections. Eligibility, even when hidden or muted, determines ambiguity. A declared function reserves ownership even with audible=false. A generic ACC or unclassified guide blocks both generated functions. Never duplicate mirrored TAB, reference or generated audio. Test the classified guide example. A practice-session gain of 30 on an unbound staff remains 30 after practice exit while the overlay is active. Disabling restores the untouched saved baseline. Empty views and reference-only selections must not fall back to a hidden cursor. Prioritise the visible practised LH over melody.
- [ ] Preserve raw instrument inference for T3 to isolate saved state. Note remaining integration checks in return, including full saved choir parts before and after reload, empty screen and print, native and external clocks. No interactive feature claims at T8.

## Verify with

While 0036 calibration holds the machine, limit work to reading, editing and fixture preparation. Defer dependency installation, compilation, browser runs and test suites until the lead confirms release. If ready for verification earlier, return a checkpoint for resumption without polling. Then run npm ci and Chromium setup. Run npm run test:harmony && npm run test:parser-diff && npm run test:api && npm run test:clock. Compare public declarations against the dispatch base. Validate both XML orders using xmllint --nonet with a locally resolved MusicXML 4.0 XSD, recording provenance and commands. Correct order must pass and reversed order must fail. CI payload tests must remain offline. Check direct import and Chromium worker produce identical mapping and diagnostics for the same fixture.

Required negative control before merge: locally invert precedence and demonstrate the split-staff assertion fails for that reason. Restore it and show the same assertion passes. Never commit fault injection. Run npm run check && npm run build && npm run test:manifest && npm run test:validation. Repeat verification after orch-deslop. No threshold changes. Record any missing evidence as partial.

## Open questions and receiver ack

No unresolved T8 product decision. Escalate any dependency on reserved files or new public API. Commit your acknowledgement first on your own branch. Return a separate handoff with exact tested commit, verification evidence and limitations. Push only your task branch and open a draft PR.

### Receiver ack

Codex (OpenAI gpt-6.3-astra) created `orch/0034-t8-part-roles` at `2e650814bc9472588fa0ae95ab0678bd525fd47e` and verified #103 is an ancestor and the plan blob matches. I will carry MusicXML identity, labels and instrument inference beside the legacy score, validate v1 roles, and test the pure screen, print, mix, ownership and practice projections. I will keep 0031, the 0036 reservation, public surfaces and integration work outside this change.

I will prepare code and fixtures only until the lead releases the timing window. After release I will compare direct and worker imports, validate both XML orders, demonstrate the precedence failure and recovery, compare declarations, run both verification groups and repeat after cleanup. No open questions. GBrain consulted at `projects/scoreflow-music-reader` and `projects/scoreflow-music-reader/timed-harmony-0034`.
