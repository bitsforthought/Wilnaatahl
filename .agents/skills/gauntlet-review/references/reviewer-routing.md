# Reviewer routing and fallback policy

This reference owns leaf-reviewer selection, parallel dispatch, and
same-provider fallback for [`gauntlet-review`](../SKILL.md). Commit identity and
publication gates live separately in
[`gauntlet-review`](../SKILL.md#commit-identity-and-publication-gate).

## Multi-provider leaf panel

When the harness supports multiple providers and nested sub-agents,
[`review-referee`](../../../../.github/agents/review-referee.md) dispatches
one fresh leaf per provider on every active axis (`Standards`, and `Spec` when
not skipped) and on every fix round:

| Provider  | Model               | Reasoning effort | Context tier |
| --------- | ------------------- | ---------------- | ------------ |
| Anthropic | `claude-sonnet-5.6` | `high`           | `default`    |
| OpenAI    | `gpt-6.1-terra`     | `high`           | `default`    |
| Google    | `gemini-4-hydrogen` | `high`           | `default`    |

Dispatch up to **6 fresh leaves in parallel** in one turn—never reuse a leaf
across axes or rounds. Pass each provider's effective model ID, `high` reasoning
effort, and `default` context tier explicitly (never `auto`, inherited settings,
or unilateral swaps), and start the default panel without asking. Only an
explicitly approved same-provider fallback changes a provider's effective model.

## Same-provider fallback

Trigger fallback **only** on reviewer-specific failures: unavailable model,
failed dispatch, settings downgrade (`high` or `default` not honoured), or an
incomplete review (including a clean `Standards` report lacking triggered-check
coverage per [leaf-reviewer.md](leaf-reviewer.md)). Never trigger fallback for
missing shared inputs (report the blocker) or substantive findings (adjudicate
them).

1. **Referee preserves and returns:** save completed leaf artifacts outside the
   repository, write an `incomplete` handoff per
   [handoff-contract.md](handoff-contract.md), and return failure details and
   paths. Never retry, substitute, or adjudicate an incomplete round alone.
2. **Coordinator asks the user:** report the affected provider, model ID, axis,
   failure reason, and preserved artifacts. Offer eligible same-provider models
   from the current session roster (exact IDs, no prices, excluding unavailable
   or `high`/`default`-incompatible models), plus a one-time retry option for
   plausibly transient failures. Require an explicit user choice for each
   affected leaf, even when only one replacement exists.
3. **Coordinator updates and dispatches a fresh referee:** record approved
   `active_substitutions` (valid across remaining axes, fix rounds, and later
   reviews only while in current session context) and/or `one_time_retries`
   (retries that exact failed leaf once) in the `incomplete` handoff, and
   dispatch a fresh `review-referee` to run only the authorized missing or
   failed leaves and finish adjudication. If a replacement or retry fails or
   downgrades, the referee preserves artifacts, updates the `incomplete`
   handoff, and returns to reopen this prompt.
4. **Unavailable or declined:** coordinator updates the `incomplete` handoff
   with `unavailable` or `declined`, marks the axis `incomplete`, and keeps the
   publication gate **blocked**.

Never persist substitutions across sessions; start from the pinned panel in a
new session or once the approval leaves session context.

## Harness degradation routes

- **Single-provider or no-nesting:** skip `review-referee` and invoke unmodified
  [`code-review`](../../code-review/SKILL.md) directly. Forward the review
  packet, axis-isolated inputs (keeping PR feedback out of `Standards`), axis
  briefs, and [leaf-reviewer.md](leaf-reviewer.md)—plus, on fix rounds,
  axis-filtered prior subclaims, original failure conditions, and
  rejected/deferred determinations—into each leaf `code-review` dispatches. The
  coordinator then runs evidence-based adjudication (never majority vote),
  verifies clean `Standards` coverage (re-dispatching any incomplete axis),
  reconciles PR-feedback exceptions, writes the cumulative handoff outside the
  repository, and enforces publication gates.
- **No leaf dispatch:** write a `blocked` handoff recording the capability
  constraint and any preserved artifact paths (`none` if none), and **block**
  immediately. Never perform an inline self-review.
