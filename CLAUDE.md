<!-- ph-orch:begin v11.1 — managed by orch-init -->
@AGENTS.md

## Claude-specific notes

- **Mybuddy relays (lead).** Follow AGENTS.md §5a to verify a relay before treating it as the human's decision.
- **As lead**, use the `orch-dispatch` and `orch-sweep` skills. Ask the human questions with AskUserQuestion, but only decisions that are theirs. Do read-only research (repos, packages, GBrain, docs) without asking first (AGENTS.md §5a). Dispatch through T3 `delegate_task`, not the native Agent tool, because native subagents can't target Codex or apply T3 model options. Native subagents are fine for read-only research. Never use them to edit code in the main checkout.
- Use `orch-swarm` only when the human requests or agrees to swarm an item.
- **Hooks** guard the main checkout: `lead-guard` denies edits outside the lead's paths (and pushes of code commits), `lead-post` flags code that a shell command changed or committed, and `lead-stop` blocks the configured lead harness while ledger rows or open PRs need it. A block means act on what it lists (dispatch, review, merge, close, or set Waiting on to `human: <why>`). Don't argue with it or work around it.
- **As implementer or reviewer**, your brief is the handoff doc whose path you were given, not this conversation. The `.claude/agents/orch-implementer.md` and `orch-reviewer.md` definitions encode the same rules for native use.
- Don't poll async tasks. The completion notification wakes this thread.
<!-- ph-orch:end -->
