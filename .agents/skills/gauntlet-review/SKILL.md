---
name: gauntlet-review
description: >-
  Review committed changes for project completion, or review a branch or PR
  since a fixed point, across Spec and Standards axes with diverse models
  when the harness supports multiple model providers.
---

# Gauntlet review

You are the main coordinator. Every commit to be pushed must pass
`gauntlet-review` before push, regardless of why it was created—whether an
initial PR commit (one stack layer, a standalone task, or a complete integration
branch) or a follow-up commit on an already-published branch (such as human PR
feedback). A delegated task's completion is not automatically a separate review
boundary. Never bypass a required `gauntlet-review` because a diff is small or
touches only one file; a one-file required review still dispatches on the
applicable route.

For a follow-up commit on an already-published branch, review that commit's
delta and the surrounding context needed to judge it against the originating
acceptance criteria (including effects on earlier accepted behaviour), rather
than re-auditing unchanged PR history. When multiple commits are to be pushed,
each requires review; reviewing only the tip does not cover unreviewed
ancestors.

This skill is the repository's completion review. Explicit user requests for
`code-review` still use that skill directly, though its single-model output
does not replace completion review when multiple model providers are available.
For implementation workflows, the
[implementation lifecycle](../../../docs/agents/implementation.md) covers
validation, commits, and safe publication.

## Ownership and read-only boundaries

- **Main coordinator (you):** owns determining whether review is required,
  pinning inputs and Spec discovery, pre-review validation checks, review packet
  assembly and axis isolation, dispatching a fresh
  [`review-referee`](../../../.github/agents/review-referee.md) per round (or
  running a
  [harness degradation route](references/reviewer-routing.md#harness-degradation-routes)),
  all user approvals (including same-provider fallback approval, Spec-absence
  confirmation, and escalations), updating fallback outcomes in a referee's
  `incomplete` handoff (and authoring handoffs on harness degradation routes)
  per the [session-local handoff contract](references/handoff-contract.md),
  assigning fixes and edits, all state-changing Git operations, and publication
  gating.
- **`review-referee`:** owns reviewer selection, leaf reviewer dispatch,
  evidence-based adjudication, clean-report coverage verification, and writing
  the structured session-local handoff artefact outside the repository for one
  pinned candidate SHA once review is required.
- **Leaf reviewers:** perform read-only inspection of one assigned axis under
  the [leaf-reviewer brief](references/leaf-reviewer.md).

Neither `review-referee` nor any leaf reviewer edits repository files, executes
builds, tests, or validation commands, or mutates Git state. Review-only
requests are strictly read-only: report adjudicated findings without editing
files, committing, amending, or publishing.

## 1. Pin the inputs and discover the Spec

Use the fixed point the user supplied (commit, branch, tag, or merge-base), or
the lifecycle's recorded review base, and pin the target candidate commit SHA
(the specified candidate commit, or `HEAD` when reviewing the current branch
tip). If no fixed point is available, ask for it. Confirm the fixed point
resolves, the diff is non-empty, the worktree is clean, and `HEAD` matches the
pinned candidate commit SHA before dispatching any round:

```text
git rev-parse <fixed-point>
git rev-parse HEAD
git status --porcelain --untracked-files=all
git diff <fixed-point>...HEAD
git log <fixed-point>..HEAD --oneline
```

If `git status --porcelain --untracked-files=all` is non-empty or `HEAD` does
not match the pinned candidate commit SHA, **fail fast and stop** so the dirty
state or checkout mismatch is resolved explicitly—do not work around it with
temporary worktrees or fallback inspection paths. Keep the checkout clean and
unchanged for the entire review round so parallel reviewers read a consistent
candidate tree.

Record the fixed-point SHA, actual merge-base, and candidate SHA (plus the
parent tip for a stacked layer). Review committed changes only, including every
in-scope new file.

Follow [`code-review`](../code-review/SKILL.md) for Spec discovery (commit issue
references, user-supplied path, or matching file under `docs/`, `specs/`, or
`.scratch/`). If none is found, ask where the Spec is; if the user confirms none
exists, record **no spec available** and skip the `Spec` axis. Do not require
Plan mode or invent a chat-requirements contract. An inaccessible referenced
Spec is missing evidence, not `no spec available`, and a skipped `Spec` axis is
not evidence of Spec compliance.

## 2. Prepare the review packet and verify validation

Keep review artefacts in session storage outside the repository unless
requested. Assemble the review packet directly using Git and existing session
artefacts (no automated packet-preparation command is required): save the pinned
commit SHAs (fixed-point, merge-base, candidate), a machine-generated diff (and
resolution diff on fix rounds), status, commit list, source manifest, discovered
Spec, and supplied validation results/log paths. Do not copy base or candidate
file trees into session storage; the clean pinned checkout already holds the
candidate tree and Git preserves base blobs by commit identity.

**Isolate pull request feedback by axis.** On follow-up commits addressing human
pull request feedback, save the pull request feedback / review-comment artefact
for `Spec` reviewers and adjudication only. Omit pull request feedback and any
feedback-derived material from `Standards` packets and prompts so `Standards`
remains an independent audit against repository standards.

**Select minimum applicable guides from the actual diff.** Consult
[CODING_STANDARDS.md](../../../CODING_STANDARDS.md) to determine which language
and focus-area guides apply to the changed files, and record their exact paths
in the `Standards` packet. Always include `docs/standards/documentation.md`
whenever `.md` files appear in the diff. Reviewers may still identify and apply
additional guides when the diff warrants them.

**Verify matching validation evidence.** Confirm supplied validation evidence
matches the pinned candidate SHA (including formatting and generated output),
not an older `HEAD`. Follow
[`validate-change`](../validate-change/SKILL.md#scope-and-reuse) when deciding
whether earlier validation runs remain valid: for Fable code changes, `.NET`
tests alone miss invalid emitted TypeScript, and TypeScript tests alone do not
exercise the `.NET` implementation. Request additional validation runs only when
existing checks leave a specific risk uncovered. Treat missing or unreadable
validation evidence as **incomplete**, not clean.

## 3. Dispatch a fresh review-referee (or harness degradation route)

Follow [reviewer routing and fallback policy](references/reviewer-routing.md) to
select the route, and follow the
[round input contracts](references/handoff-contract.md#round-input-contracts)
and
[missing or unreadable handoff guard](references/handoff-contract.md#missing-or-unreadable-handoff-guard)
when assembling dispatch inputs:

- **Multi-provider harness with nested sub-agent support:** invoke a **fresh
  [`review-referee`](../../../.github/agents/review-referee.md)** instance for
  this single pinned candidate SHA (never rely on cross-round agent resume),
  passing the initial-round, fix-round, or resumed-round inputs defined in
  [handoff-contract.md](references/handoff-contract.md#round-input-contracts).
- **Single-provider, no-nesting, or no-dispatch harness:** follow
  [harness degradation routes](references/reviewer-routing.md#harness-degradation-routes).

## 4. Handle approvals, fix rounds, and completion

### Same-provider fallback and escalation approvals

When `review-referee` returns a reviewer-specific failure, incomplete review
(including a clean `Standards` report lacking triggered-check coverage
evidence), or settings downgrade with preserved leaf-review artefacts, execute
the coordinator steps in
[same-provider fallback](references/reviewer-routing.md#same-provider-fallback).

If `review-referee` flags experimental or codebase evidence contradicting a
requested rationale in a way that affects correctness or safety, resolve the
decision with the user before assigning changes.

### Fix rounds and five-round cap

For review-only requests, skip fix rounds and go directly to the final record
and summary below.

For implementation work with unresolved blocking findings or acceptance-critical
unverified concerns:

1. Assign accepted fixes to the responsible edit owner; the
   [implementation lifecycle](../../../docs/agents/implementation.md) requires
   matching validation and squashing unpublished work into the revised commit to
   be pushed before the next review round.
2. Re-verify the clean pinned-checkout precondition (Step 1) for the new
   candidate SHA, prepare the fix-round packet with the resolution diff and
   updated validation evidence (Step 2), and dispatch a fresh `review-referee`
   (or follow the harness degradation route) per Step 3.

Allow **at most five rounds total**:

- Stop early when a complete round finishes with no genuine blocking findings or
  acceptance-critical uncertainties remaining and all deferrals resolved.
- Escalate unresolved findings after round five, repeated disagreement, or lack
  of progress; never start round six or declare unfinished work complete.

### Context discipline and cross-PR checkpoints

Use fresh contexts for independent review cycles and reference artefact paths
rather than pasting transcripts. When handing off across separate pull requests,
carry only a compact checkpoint (settled commit/base identities, review
outcomes, handoff and validation paths, and key decisions)—kept general and
independent of stacked PR workflows.

## Commit-identity and publication gate

Review approval applies strictly to the exact reviewed commit SHA. Modifying,
squashing, or replacing the commit after review (even with an identical Git
tree) creates a new commit identity that requires a new review before push.

Keep the publication gate **blocked** whenever any of the following hold:

- Missing shared inputs, unreadable or mismatched validation evidence, or an
  inaccessible referenced Spec.
- A missing or unreadable prior handoff artefact on a fix round.
- Any failed, incomplete, or settings-downgraded leaf review (including a clean
  `Standards` report lacking triggered-check coverage evidence) without an
  approved, completed same-provider fallback.
- Any unresolved **Defect**, **Standards violation**, or acceptance-critical
  **Unverified concern**, or an escalated round-five stop.

Record the accepted base and reviewed commit SHAs, axis and focus-area
decisions, handoff artefact and validation paths, and round count. Report a
concise consolidated summary to the user: completion or blocked status, axis and
skipped/incomplete states, genuine findings, and key decisions. Keep clean
reports short and never dump raw reviewer transcripts verbatim.
