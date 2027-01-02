# Session-local handoff contract

At the end of every round—including early `incomplete` returns—[`review-referee`](../../../../.github/agents/review-referee.md)
writes one cumulative handoff artifact in session storage **outside the
repository**. On that route, the coordinator updates `incomplete` handoffs for
fallback outcomes (and may update `active_substitutions` or clear stale fallback
state on a prior `fixes-required` handoff before the next fix round). The
coordinator writes handoffs directly only on
[harness degradation routes](reviewer-routing.md#harness-degradation-routes).

## Required fields

Record every field explicitly (use `none` or `not applicable` rather than
omitting it):

- **Pinned SHAs:** `base_sha`, `merge_base_sha`, `candidate_sha`,
  `prior_reviewed_sha` (`not applicable` on round 1).
- **Round:** `round_number` (`1`–`5`) and `round_status` (`clean`,
  `fixes-required`, `incomplete`, `blocked`, or `escalated`).
- **Axes and gates:** `Standards` (applied guides, focus-area decisions, and why
  borderline areas were skipped); `Spec` (source path, or user-confirmed
  `no spec available`—never evidence of Spec compliance); and round-level
  blockers or fallback state (failed axis, provider, model ID, failure reason,
  and `fallback_outcome`: `pending-approval`, `approved-resumption`, `declined`,
  or `unavailable`).
- **Cumulative adjudicated determinations (rounds 1–N):** originating round,
  originating axis (`Standards` or `Spec`; feedback-derived findings belong to
  `Spec`), classification, evidence pointers, merged duplicates, disposition
  (`accepted`, `rejected`, `deferred`, or `resolved`) with rationale, and
  resolving changes (resolving round, diff changes, verification evidence;
  `none` while open). Retain prior `rejected` items so they stay settled absent
  new contrary evidence. Keep PR-feedback findings and reconciliations (such as
  human-requested standards exceptions) out of `Standards`—record them under
  `Spec` or an adjudication-only note never sent to `Standards` leaves.
- **Outstanding findings:** every unresolved blocking finding or
  acceptance-critical unverified concern decomposed into discrete verifiable
  subclaims, each stating its originating axis (`Standards` or `Spec`), the
  specific condition or failure to recheck, and concrete evidence pointers.
- **Per-reviewer outcomes:** provider, effective model ID, reasoning effort,
  context tier, axis, status (`complete`, `failed`, `incomplete`, or
  `settings-downgraded`), clean `Standards` coverage-check result, failure
  reason, and preserved artifact path.
- **Session fallback state:** `active_substitutions`
  (`provider -> effective_model`, or `none`) and `one_time_retries` (zero or
  more `{provider, model, axis, failure}` entries, or `none`; cleared to `none`
  on initial `incomplete` returns and when a round finishes or ends `incomplete`
  without resumption). Both apply only while the user's approval remains in
  current session context; clear stale entries to `none` before dispatch, and
  never treat a handoff alone as cross-session authorization. Initial
  `incomplete` handoffs carry prior determinations and subclaims forward
  unchanged.

## Fix-round input restriction

On round 1, pass the pinned SHAs, `round_number` (`1`), axis-isolated packet
paths, axis applicability, matching validation evidence, and any current-session
`active_substitutions`.

On fix rounds (2–5), pass the fresh `review-referee` **only**:

1. Next pinned SHAs (`base_sha`, `merge_base_sha`, `candidate_sha`,
   `prior_reviewed_sha`).
2. Fix-round packet (resolution diff, updated manifest, and axis-isolated
   inputs).
3. Matching validation evidence for the new `candidate_sha`.
4. Prior round's handoff path (with `active_substitutions` updated if a new
   same-session substitution was approved since).

Never pass raw leaf reports, conversation transcripts, or ad-hoc fallback prose.
From a `fixes-required` handoff (`candidate_sha == prior_reviewed_sha`), the
referee derives `round_number + 1` (escalating past `5`), axis applicability,
and `active_substitutions`.

Missing, unreadable, incomplete, or SHA-mismatched prior handoffs **block
immediately**—never reconstruct from memory or transcripts, retry automatically,
or treat the round as clean.

## Resuming an incomplete round

Check this branch first whenever a handoff path is supplied. The coordinator
records `fallback_outcome: approved-resumption` plus the approved
`active_substitutions` and/or `one_time_retries` in the `incomplete` handoff,
then dispatches a fresh `review-referee` for the same `round_number` (initial
inputs + handoff on round 1; the 4 fix-round items on fix rounds).

Before resuming, `review-referee` verifies `candidate_sha` matches,
`round_status` is `incomplete`, `fallback_outcome` is `approved-resumption`, and
every missing or failed leaf is authorized by either a different replacement
model in `active_substitutions` or an exact `{provider, model, axis, failure}`
match in `one_time_retries` (blocking immediately otherwise). It preserves
completed artifacts, runs only the authorized missing or failed leaves, and
completes adjudication.
