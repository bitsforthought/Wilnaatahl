# Session-local handoff contract

At the end of every review round—including when returning early with
`round_status: incomplete` after a reviewer-specific failure—[`review-referee`](../../../../.github/agents/review-referee.md)
writes one structured session-local handoff artefact in session storage
**outside the repository**. On that multi-provider route, the main coordinator
does not author a replacement handoff from scratch: it updates a referee-created
`incomplete` handoff for fallback outcomes (either approved resumption state or
terminal `declined` / `unavailable` status), and may update a prior
`fixes-required` handoff only before the next fix-round dispatch to record a
newly approved same-session substitution in `active_substitutions` or to clear
`active_substitutions` and `one_time_retries` to `none` when the related user
approval is no longer present in the current session context. The
main coordinator authors the session-local handoff artefact directly only on the
[harness degradation routes](reviewer-routing.md#harness-degradation-routes)
(single-provider/no-nesting route and the no-leaf-dispatch `blocked` route),
where no `review-referee` runs.

Each subsequent fix round consumes the prior round's handoff artefact as its
sole historical input so fresh `review-referee` instances stay compact without
relying on cross-round agent resume.

## Required fields

Record every field below explicitly (use `none` or `not applicable` rather than
omitting a field):

- **Pinned SHAs:**
  - `base_sha`: resolved fixed-point commit SHA.
  - `merge_base_sha`: actual Git merge-base SHA between `base_sha` and
    `candidate_sha`.
  - `candidate_sha`: pinned commit SHA reviewed in this round.
  - `prior_reviewed_sha`: previous round's reviewed candidate SHA on fix rounds
    (`not applicable` on round 1).
- **Round metadata:**
  - `round_number`: integer from `1` to `5`.
  - `round_status`: one of `clean`, `fixes-required`, `incomplete`, `blocked`,
    or `escalated`.
- **Axis applicability and round decisions:**
  - `Standards` status (`active` plus applied guides and focus-area
    applicability decisions, including why any borderline focus area was
    skipped).
  - `Spec` status (`active` with Spec source path, or `no spec available` only
    when confirmed by the user; note that `no spec available` is not evidence of
    Spec compliance).
  - Any round-level gating decisions or blockers (for example, inaccessible
    referenced Spec, missing validation evidence, round-cap escalation, or—when
    `round_status` is `incomplete`—the failed axis, provider, model ID, failure
    reason, and `fallback_outcome`: `pending-approval`, `approved-resumption`,
    `declined`, or `unavailable`).
- **Adjudicated determinations (cumulative across rounds 1 through N):** retain
  all prior rounds' accepted, rejected, and deferred determinations alongside
  every new determination from the current round so a fresh round `N + 1`
  referee can distinguish settled or rejected findings from new claims using
  only this handoff. For each determination, record:
  - **originating round** (`1`–`5`) and **originating axis** (`Standards` or
    `Spec`; tag any finding derived from human pull request feedback as
    `Spec`, never `Standards`);
  - classification (`Defect`, `Standards violation`, `Unverified concern`, or
    `Optional improvement`), supporting evidence pointers, and disposition
    (`accepted`, `rejected`, `deferred`, or `resolved`) with rationale. Keep
    `Standards`-tagged determinations—including their rationale and evidence
    pointers—free of human pull request feedback or feedback-derived material;
    record human pull request feedback reconciliation (such as intentional
    human-requested standards exceptions) strictly in `Spec`-tagged
    determinations or a separate **Adjudication-only feedback reconciliation**
    note that is never forwarded to `Standards` leaf reviewers;
  - **consolidated duplicates:** which reviewer reports were merged into a
    single finding when multiple reviewers flagged the same underlying issue;
  - **resolving changes:** when a previously open accepted or deferred finding
    is resolved in a fix round, update its disposition to `resolved` and record
    the resolving round number, specific candidate-diff changes, and
    verification evidence (`none` while open or on round 1). Retain every
    `rejected` determination across subsequent rounds so rejected findings are
    not re-raised absent new contrary evidence.
- **Outstanding findings (decomposed subclaims):** for every still-unresolved
  blocking finding or acceptance-critical unverified concern, decompose the
  failure into discrete, verifiable subclaims. Each subclaim must state:
  - its **originating axis** (`Standards` or `Spec`; keep all feedback-derived
    subclaims, rationale, and evidence pointers under `Spec`, never
    `Standards`),
  - the specific condition or original failure to recheck, and
  - concrete evidence pointers (file paths, symbols/sections, diff hunks, or
    required validation output).
- **Per-reviewer outcomes:** for each dispatched leaf reviewer, record provider,
  effective model ID, reasoning effort, context tier, axis, completion status
  (`complete`, `failed`, `incomplete`, or `settings-downgraded`), triggered-check
  coverage-evidence check result (for clean `Standards` reports), failure reason
  when not complete, and preserved artefact path when applicable.
- **Coordinator-approved fallback state:** store fallback approvals here rather
  than in ad-hoc dispatch prose, keeping persistent overrides separate from
  single-use retries:
  - `active_substitutions`: active provider-to-model overrides explicitly
    approved by the user in this session (`provider -> effective_model`, valid
    only while the user approval remains in the current session context), or
    `none`.
  - `one_time_retries`: a collection (zero or more entries, or `none`) of
    independently user-approved single retries, one per failed leaf dispatch:
    `{provider, model, axis, failure}`. Each entry authorizes retrying only that
    exact failed leaf dispatch **once** while its user approval remains in the
    current session context—never authorizing automatic retries, unrelated axes,
    or unapproved failed leaves—and is reset to `none` once the round completes
    or ends `incomplete` without resumption.

  A stored `active_substitutions` or `one_time_retries` entry is usable **only**
  when the main coordinator confirms its user approval remains in the current
  session context; otherwise the coordinator clears both fields to `none` in the
  handoff before dispatch, and `review-referee` never treats the handoff
  artefact alone as cross-session authorization.

When `review-referee` writes an initial `incomplete` handoff before returning to
the coordinator, it records `fallback_outcome: pending-approval`, preserves
completed leaf-review artefact paths, sets `one_time_retries: none`, retains
`active_substitutions`, and (on fix rounds) carries forward the prior handoff's
cumulative adjudicated determinations and outstanding decomposed subclaims
unchanged. When a round completes, `review-referee` writes the cumulative
handoff carrying forward prior determinations, updating resolved items with
resolving changes, retaining `active_substitutions`, and clearing
`one_time_retries` to `none`.

## Round input contracts

Keep dispatch prompts compact by passing artefact and repository paths rather
than pasting transcripts.

### Initial round

Pass the pinned SHAs (`base_sha`, `merge_base_sha`, `candidate_sha`),
`round_number` (`1`), review packet paths (keeping human pull request feedback
isolated from `Standards`), axis applicability (`Standards`, and `Spec` or
user-confirmed `no spec available`), matching validation evidence paths, and any
`active_substitutions` already approved earlier in the same session.

### Fix-round input restriction

On a fix round (rounds 2–5), the main coordinator supplies the fresh
`review-referee` **only**:

1. The next pinned candidate SHA (alongside `base_sha`, `merge_base_sha`, and
   `prior_reviewed_sha`).
2. The fix-round review packet containing the resolution diff, updated source
   manifest, and axis-isolated inputs (applicable `Standards` guides, plus Spec
   source and any follow-up pull request feedback only when `Spec` is active).
3. Matching validation evidence verified against the new candidate SHA.
4. The prior round's handoff artefact path.

Never pass raw leaf reviewer reports, conversation transcripts, or extra
ad-hoc fallback prompt prose to the fresh `review-referee`. If the user approves
a new same-session substitution after the prior `fixes-required` handoff was
written (for example, during another `gauntlet-review` in the same session), the
main coordinator updates `active_substitutions` in that prior handoff before
dispatching the next fix round so the 4-item input list stays unchanged.

For an ordinary fix round (`prior_handoff.candidate_sha == prior_reviewed_sha`
and `round_status: fixes-required`), `review-referee` derives from the prior
handoff and fix-round packet:

- `round_number` as `prior_handoff.round_number + 1` (within `2`–`5`; stop and
  escalate if it would exceed `5`);
- axis applicability from `prior_handoff` reconciled with the fix-round packet's
  axis-isolated inputs; and
- `active_substitutions` from `prior_handoff`'s coordinator-approved fallback
  state.

### Resumed round after approved fallback

Check this branch **first** whenever a handoff path is supplied. When resuming
an interrupted round after user-approved same-provider fallback, the coordinator
updates the referee's `incomplete` session-local handoff artefact with
`fallback_outcome: approved-resumption` and the approved `active_substitutions`
and/or `one_time_retries` entries, then dispatches a fresh `review-referee`
pointing to that handoff artefact (on round 1, the initial-round inputs plus
that round-1 handoff path; on a fix round, the same 4-item fix-round list above
with item 4 pointing to that updated round handoff).

Before resuming, `review-referee` must verify **all** of the following:

- `handoff.candidate_sha` matches `candidate_sha`, `handoff.round_status` is
  `incomplete`, and `fallback_outcome` is `approved-resumption`.
- Every missing or failed leaf dispatch recorded in `Per-reviewer outcomes` is
  explicitly authorized in `Coordinator-approved fallback state` by either:
  - an `active_substitutions` override for that provider whose replacement model
    ID **differs from** the failed effective model ID recorded for that leaf, or
  - an exact matching `{provider, model, axis, failure}` entry in
    `one_time_retries`.
- Reject an `active_substitutions` entry equal to the failed effective model ID
  unless an exact matching `one_time_retries` entry was explicitly approved.

When verified, `review-referee` keeps `round_number` unchanged, preserves all
completed leaf results, and dispatches only the authorized missing or failed
leaf sessions.

### Legacy handoff migration

When a fix round supplies a readable prior handoff generated under a preceding
schema—whether predating explicit per-determination `originating axis` tags or
the structured `Coordinator-approved fallback state` section, or already
carrying axis tags and structured fallback state while still using the singular
`one_time_retry` field—migrate it before applying the required-field guard using
**only** that supplied handoff artefact (never raw leaf reviewer reports or
conversation transcripts):

- Derive each determination's and subclaim's `originating axis` from its
  recorded `Consolidated reports` / axis attribution, splitting cross-axis
  consolidated findings into separate `Standards` and `Spec` determinations as
  needed.
- Preserve all prior accepted, rejected, and deferred decisions, resolving
  changes, and active substitutions; map any legacy singular `one_time_retry`
  field into `one_time_retries` (`none` to `none`, or its single authorized
  entry to a one-element collection without widening authorization, subject to
  the same-session context check) and treat an absent `one_time_retries` field
  as `none`. Write the migrated fields into the current round's cumulative
  handoff.
- **Block immediately** only if required provenance (pinned SHAs, round number,
  or determinable axis provenance for any determination) cannot be derived from
  the supplied handoff artefact itself.

## Missing or unreadable handoff guard

If the supplied handoff artefact path is missing, unreadable, missing required
fields (other than fields safely recoverable under
[Legacy handoff migration](#legacy-handoff-migration)), or mismatched with the
pinned SHAs on a fix round or a resumed round (including resumed round 1)—or
fails the resumption authorization checks above when resuming an `incomplete`
round—**block immediately**. Do not reconstruct prior findings from memory or
raw transcripts, do not retry automatically, and do not treat the round as
clean.
