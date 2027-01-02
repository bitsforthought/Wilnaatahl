---
name: gauntlet-review
description: >-
  Review committed changes for project completion, or review a branch or PR
  since a fixed point, across Spec and Standards axes with diverse models
  when the harness supports multiple model providers.
---

# Gauntlet review

You are the main coordinator. Every commit to be pushed must pass
`gauntlet-review` before push—initial PR commits, stack layers, standalone
tasks, and follow-up commits on published branches (such as human PR feedback).
Never bypass review for a small or one-file diff; a delegated task's completion
is not a separate review boundary.

On a follow-up commit to an already-published branch, review that commit's delta
plus the surrounding context needed to judge it against originating acceptance
criteria (including effects on earlier accepted behaviour), not unchanged PR
history. When pushing multiple commits, review each one; reviewing only the tip
does not cover unreviewed ancestors.

This skill is the repository's completion review. Explicit user requests for
`code-review` still invoke it directly, though its single-model output does not
replace completion review when multiple providers are available. See
[implementation lifecycle](../../../docs/agents/implementation.md) for
validation, commits, and publication.

## Ownership and boundaries

- **Coordinator (you):** review necessity, pinning inputs and Spec discovery,
  pre-review validation, packet assembly and axis isolation, dispatching a fresh
  [`review-referee`](../../../.github/agents/review-referee.md) (or degradation
  route), all user approvals, updating `incomplete` handoffs (and authoring
  handoffs on degradation routes), assigning fixes, Git mutations, and
  publication gating.
- **`review-referee`:** leaf dispatch, evidence-based adjudication, clean-report
  coverage checks, and writing the cumulative handoff artifact outside the
  repository.
- **Leaf reviewers:** read-only single-axis inspection per
  [leaf-reviewer.md](references/leaf-reviewer.md).

Neither `review-referee` nor leaf reviewers edit files, run builds or tests, or
mutate Git. Review-only requests are strictly read-only.

## 1. Pin inputs and discover the Spec

Pin the fixed point (user-supplied commit, branch, tag, merge-base, or recorded
review base; ask if missing) and the candidate SHA (specified commit or `HEAD`).
Confirm the fixed point resolves, the diff is non-empty, the worktree is clean,
and `HEAD` matches the candidate SHA:

```text
git rev-parse <fixed-point>
git rev-parse HEAD
git status --porcelain --untracked-files=all
git diff <fixed-point>...HEAD
git log <fixed-point>..HEAD --oneline
```

If the worktree is dirty or `HEAD` does not match the candidate SHA, **fail fast
and stop**—never work around it with temporary worktrees. Keep the checkout
clean for the entire round. Record the fixed-point SHA, merge-base SHA, and
candidate SHA (plus parent tip for stacked layers). Review committed changes
only, including new files.

Discover the Spec per [`code-review`](../code-review/SKILL.md). If none is
found, ask; if the user confirms none exists, record **no spec available** and
skip `Spec`. Never require Plan mode or invent a chat-requirements contract. An
inaccessible referenced Spec is missing evidence, not `no spec available`, and
skipping `Spec` is not Spec compliance.

## 2. Prepare the packet and verify validation

Keep review artifacts in session storage outside the repository. Assemble the
packet directly from Git and existing artifacts: pinned SHAs, machine-generated
diff (plus resolution diff on fix rounds), status, commit list, manifest, Spec,
and validation paths. Leave base and candidate file trees in Git and the clean
pinned checkout rather than copying them.

- **Isolate PR feedback:** on follow-up commits addressing human PR feedback,
  place feedback artifacts in `Spec` and adjudication inputs only—omit them and
  feedback-derived material from `Standards`.
- **Select minimum applicable guides:** consult
  [CODING_STANDARDS.md](../../../CODING_STANDARDS.md) against the actual diff
  and list exact guide paths in the `Standards` packet. Always include
  `docs/standards/documentation.md` when `.md` files change. Reviewers may add
  guides if warranted.
- **Verify matching validation evidence:** confirm validation matches the pinned
  candidate SHA (including formatting and generated output). Follow
  [`validate-change`](../validate-change/SKILL.md#scope-and-reuse) for reuse
  (for Fable changes, `.NET` and TypeScript tests cover different failure
  modes). Request extra runs only for uncovered risks. Missing or unreadable
  validation is **incomplete**, not clean.

## 3. Dispatch a fresh referee (or degradation route)

Choose the route per [reviewer-routing.md](references/reviewer-routing.md) and
assemble inputs per [handoff-contract.md](references/handoff-contract.md):

- **Multi-provider harness with nesting:** dispatch a fresh
  [`review-referee`](../../../.github/agents/review-referee.md) for this single
  candidate SHA (never rely on cross-round resume).
- **Single-provider, no-nesting, or no-dispatch:** follow
  [harness degradation routes](references/reviewer-routing.md#harness-degradation-routes).

## 4. Handle approvals, fix rounds, and completion

- **Approvals:** on reviewer-specific failures or incomplete leaves, run the
  coordinator steps in
  [same-provider fallback](references/reviewer-routing.md#same-provider-fallback).
  If the referee flags codebase or experimental evidence contradicting a
  requested rationale on correctness or safety, resolve the decision with the
  user before assigning fixes.
- **Fix rounds and 5-round cap:** review-only requests skip fix rounds and go
  straight to the final summary. For implementation work with unresolved
  blocking findings or acceptance-critical unverified concerns, assign fixes,
  validate and squash into the revised commit per
  [implementation lifecycle](../../../docs/agents/implementation.md), then
  repeat Steps 1–3 for the new SHA. Allow **at most five rounds**: stop early
  when a complete round finishes clean with deferrals resolved; escalate after
  round five, repeated disagreement, or lack of progress—never start round six
  or declare unfinished work complete.
- **Context discipline and cross-PR checkpoints:** use fresh contexts and
  artifact paths rather than pasting transcripts. Across separate PRs, carry
  only a compact checkpoint (commit/base identities, outcomes, handoff and
  validation paths, and key decisions), independent of stacked-PR workflows.

## Commit-identity and publication gate

Review approval binds strictly to the exact reviewed commit SHA. Modifying,
squashing, or replacing the commit after review (even with an identical Git
tree) requires a new review before push.

Keep the publication gate **blocked** whenever any of the following hold:

- Missing shared inputs, unreadable or mismatched validation evidence, or an
  inaccessible referenced Spec.
- Missing, unreadable, incomplete, or SHA-mismatched prior handoff on a fix or
  resumed round.
- Any failed, incomplete, or settings-downgraded leaf (including a clean
  `Standards` report lacking triggered-check coverage) without an approved,
  completed same-provider fallback.
- Any unresolved **Defect**, **Standards violation**, or acceptance-critical
  **Unverified concern**, or a round-five escalation.

Record accepted SHAs, axis and focus-area decisions, handoff and validation
paths, and round count. Return a concise summary (status, axis and
skipped/incomplete states, genuine findings, and key decisions); keep clean
reports short and never paste raw transcripts.
