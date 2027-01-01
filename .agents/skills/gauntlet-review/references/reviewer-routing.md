# Reviewer routing and fallback policy

This reference defines leaf-reviewer model selection, parallel dispatch routing,
and same-provider fallback rules for [`gauntlet-review`](../SKILL.md). Commit
identity, review necessity, and publication gates live separately in
[`gauntlet-review`](../SKILL.md#commit-identity-and-publication-gate).

## Multi-provider leaf panel

When the harness supports multiple model providers and nested sub-agent
dispatch, [`review-referee`](../../../../.github/agents/review-referee.md)
dispatches one fresh leaf reviewer per provider on every applicable axis
(`Standards`, and `Spec` when not skipped) and on every fix round:

| Provider  | Model               | Reasoning effort | Context tier |
| --------- | ------------------- | ---------------- | ------------ |
| Anthropic | `claude-sonnet-5.6` | `high`           | `default`    |
| OpenAI    | `gpt-6.1-terra`     | `high`           | `default`    |
| Google    | `gemini-4-hydrogen` | `high`           | `default`    |

Dispatch up to **6 fresh leaf sub-agents in parallel** in one turn—3 for
`Standards` and 3 for `Spec` (omitting `Spec` when **no spec available**).
Never reuse a leaf reviewer session across axes or rounds.

Each pinned entry is that provider's initial effective model. A pre-emptive user
preference does not replace it; only an explicitly approved same-provider
fallback changes it while the choice remains in session context. Pass each
provider's effective model ID, `high` reasoning effort, and `default` context
tier explicitly on every dispatch rather than using `auto`, inheriting parent
settings, or selecting alternate models unilaterally. Start the default panel
without asking the user to choose models.

## Same-provider fallback

Trigger same-provider fallback **only** when an effective model is unavailable,
its dispatch fails, or its review is incomplete for reviewer-specific reasons
(including a harness report that `high` reasoning effort or `default` context
tier could not be honoured, or a clean `Standards` report lacking
triggered-check coverage evidence under the
[leaf-reviewer brief](leaf-reviewer.md)). Do not trigger model substitution for
missing shared inputs (report the actual blocker instead) or for substantive
findings (route those through adjudication).

Fallback ownership splits strictly between `review-referee` and the main
coordinator:

1. **`review-referee` preserves, writes initial incomplete handoff, and
   returns:** save every completed leaf-review artefact from the round in
   session storage outside the repository, write the round's initial incomplete
   session-local handoff artefact per the
   [session-local handoff contract](handoff-contract.md), and return the failure
   context, preserved artefact paths, and handoff path to the main coordinator.
   Do not retry, substitute models, or adjudicate an incomplete round
   automatically.
2. **Main coordinator obtains explicit user approval:**
   - Report the affected provider, model ID, axis, and failure reason, and confirm
     that completed reviews from the round are preserved.
   - Build the choice list from the current session's model roster for that same
     provider, showing exact model IDs without prices. Exclude models known to
     be unavailable or incompatible with `high` reasoning effort and `default`
     context tier.
   - For each plausibly transient failure, include an explicit option to retry
     that same model once. Require an explicit user selection for each affected
     provider/leaf even when only one eligible replacement exists; never retry
     or substitute automatically.
3. **Approved substitution or one-time retry:**
   - **Same-provider substitution (`active_substitutions`):** applies an
     approved replacement model (dispatched with `high` reasoning effort and
     `default` context tier) across remaining axes, subsequent fix rounds, and
     later `gauntlet-review` invocations **only within the same session while
     the choice remains in session context** (for a substitution approved after
     a prior `fixes-required` handoff, update `active_substitutions` in that
     handoff before next-round dispatch per
     [Fix-round input restriction](handoff-contract.md#fix-round-input-restriction)).
   - **One-time retries (`one_time_retries`):** each independently user-approved
     entry authorizes retrying only that specific failed leaf dispatch **once**
     for this round without creating a provider override or permitting automatic
     retries on other leaves or subsequent failures.
   - The main coordinator updates the referee's incomplete handoff artefact with
     the resumption approval and fallback state per the
     [resumed-round contract](handoff-contract.md#resumed-round-after-approved-fallback),
     and dispatches a **fresh `review-referee`** pointing to that handoff
     artefact so it runs only the authorized failed or missing leaf dispatches,
     combines them with the preserved artefacts, completes adjudication, and
     writes the round's final handoff artefact.
   - If a replacement or retried dispatch fails or the harness reports a
     settings downgrade, `review-referee` preserves completed artefacts, writes
     the updated incomplete handoff, and returns to the main coordinator to
     reopen this fallback prompt rather than retrying, substituting
     automatically, or counting the review complete.
4. **Unavailable or declined fallback:** if no usable same-provider option
   exists or the user declines, the main coordinator updates the referee's
   incomplete handoff artefact with the terminal fallback outcome per
   [handoff-contract.md](handoff-contract.md), records the affected axis as
   **incomplete**, and keeps the publication gate **blocked**.

Do not persist replacement choices across sessions or add a recovery or
preference store; start from the pinned panel above in a new session or when a
prior choice is no longer in session context.

## Harness degradation routes

- **Single-provider harness or no nested sub-agent dispatch:** when the harness
  offers only one model provider or cannot nest sub-agents (preventing
  `review-referee` from spawning leaf reviewers), the main coordinator skips
  `review-referee` and the multi-provider fan-out and invokes unmodified
  [`code-review`](../../code-review/SKILL.md) directly. Supply the
  axis-specific inputs (preserving pull request feedback isolation), review
  packet, assigned axis brief, and [leaf-reviewer brief](leaf-reviewer.md), and
  direct `code-review` to forward them into each leaf reviewer sub-agent it
  dispatches. On fix rounds, filter the prior handoff's decomposed subclaims,
  original failure conditions, and prior rejected/deferred determinations by
  axis (keeping `Spec` items, human pull request feedback, and adjudication-only
  feedback reconciliation out of `Standards`) and direct `code-review` to
  forward each axis's filtered items into its corresponding leaf reviewer so
  every subclaim and original failure condition required by `leaf-reviewer.md`
  is rechecked. On this route, the main
  coordinator runs evidence-based adjudication (never by majority vote),
  verifies clean `Standards` triggered-check coverage evidence against
  `leaf-reviewer.md` (re-dispatching any incomplete axis before counting the
  round complete), reconciles human pull request feedback exceptions, writes the
  cumulative [session-local handoff artefact](handoff-contract.md) outside the
  repository at the end of each round, and enforces the publication gates.
- **No leaf reviewer dispatch possible:** if the harness cannot dispatch leaf
  reviewers at all, the main coordinator writes a blocked session-local handoff
  artefact per the [session-local handoff contract](handoff-contract.md)
  recording the capability-constraint reason and any preserved artefact paths
  (`none` if none exist), and **blocks** immediately. Do not perform an inline
  self-review or treat the gate as clean.
