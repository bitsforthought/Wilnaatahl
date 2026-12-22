# Implementation lifecycle

This document is for the **coordinator**: the agent running `/implement-pr`,
`/implement-stacks`, or ad-hoc implementation and PR-feedback work. Read it
before starting work. You own state-changing Git operations, assign edits, check
the complete change, commit it, and organize its review. An **implementer**
makes assigned changes inside its assigned checkout or worktree, runs focused
checks, and returns uncommitted changes.

Every commit to be pushed requires
[`gauntlet-review`](../../.agents/skills/gauntlet-review/SKILL.md) before push,
regardless of why it was created—including follow-up commits on an
already-published branch, such as responses to human PR feedback.

## Assign the work

Before assigning edits, identify the acceptance criteria, review base, and Git
ownership boundaries. Assign each edit scope to one implementer.
Record the tip to preserve: the last-pushed commit, or the starting parent for
a new branch. When the user explicitly hands over an unpublished commit
eligible for revision under
[Published history](../../AGENTS.md#published-history), record that commit's
parent as the tip to preserve only when that parent is already the last-pushed
commit or the branch's published base; otherwise stop. For a tool-managed stack
repair, use the
[repair guidance](../../.agents/skills/implement-stacks/references/recovery.md#repair-a-lower-layer)
to identify its rebased equivalent.
Stop if that range would include unrelated local commits.

Use the spec or plan's Testing Decisions and [testing standards](../standards/testing.md).
Obtain any missing approval for test seams before test authoring. Reuse approval
for an existing seam; an implementer returns a proposed new or changed seam to you for
confirmation. `to-spec` already provides this agreement. `grill-with-docs` can
help prepare it; no separate approval document is required.

For behavioural changes, apply `tdd` with vertical red/green slices: plan tests
before implementation, and verify that RED compiles, runs, and fails for the
intended behavioural reason (adding the smallest type-correct returning stub if
needed—a missing symbol or compiler error is not RED). Wilnaatahl's rules for
testing foundational internal F# primitives and the checked .NET ECS mock
([testing standards](../standards/testing.md#which-interfaces-to-test-directly))
take precedence over `tdd`'s blanket public-only and no-owned-doubles guidance.

Read these references for work you do yourself; pass them to assigned implementers:

| Work                                                             | Required guidance                                                                           |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Behavioural changes                                              | [`tdd`](../../.agents/skills/tdd/SKILL.md) and [testing standards](../standards/testing.md) |
| F# source, tests, or `scripts/*.fsx` and `package.json` commands | [`fsharp-code`](../../.agents/skills/fsharp-code/SKILL.md)                                  |
| TypeScript, React, or Three.js source and Vitest tests           | [`typescript-code`](../../.agents/skills/typescript-code/SKILL.md)                          |

Require focused tests and type checks during implementation. For changes without
executable behaviour, require the applicable instruction or document checks,
not an invented behavioural test. Implementers do not run separate completion
reviews.

Require a report marked **candidate** (ready for your checks, not complete) or
**blocked**. It must list changed files, decisions, focused commands and results,
evidence paths, and unresolved concerns. Changed behaviour needs meaningful RED
evidence. Check the report against the actual change; return omissions to the
same implementer. Pass paths, not copied logs. Reuse unchanged check results
according to [`validate-change`](../../.agents/skills/validate-change/SKILL.md#scope-and-reuse).

## Validate, prepare, and review

Apply these steps to the complete task, layer, or follow-up change before
pushing:

1. Run [`validate-change`](../../.agents/skills/validate-change/SKILL.md).
   Inspect formatting and refactoring output. Record the checked content,
   including generated changes; the old `HEAD` alone does not identify it.
2. Stage only in-scope changes, inspect the staged diff, and prepare the
   commit to be pushed using
   [Prepare the commit to be pushed](#prepare-the-commit-to-be-pushed).
   All in-scope changes must be committed before review. Preserve unrelated
   user changes without adding or discarding them.
3. Record the base and candidate commit SHAs, then run
   [`gauntlet-review`](../../.agents/skills/gauntlet-review/SKILL.md) on that
   exact commit. For a follow-up commit on an already-published branch, review
   that commit's delta and the surrounding context needed to judge it against
   the originating acceptance criteria. If multiple commits are to be pushed,
   each requires review.
4. Assign accepted fixes and required refactoring to the responsible implementer.
   Refactoring takes place during review fixes, outside the TDD red/green loop.
   Remove dead code and its unused supporting types, keep comments accurate,
   and preserve appropriate visibility. Collect focused results, validate the
   changed content as required, prepare the revised commit using
   [Prepare the commit to be pushed](#prepare-the-commit-to-be-pushed), and run
   `gauntlet-review` again.
5. Push or declare completion only after validation passes, `gauntlet-review`
   accepts that exact commit SHA, and the worktree and remote tip checks pass.
   A local commit alone does not authorize publication.

The review is required even for small or instruction-only changes.
Stop and report **blocked** if a required check or review remains unresolved.
For a validation-only request, run `validate-change` on the existing change
without starting implementation, seam approval, commits, or a new completion
review.

## Handling review feedback

Separate the requested outcome from its stated rationale. If experimental
evidence contradicts a premise affecting correctness or safety, explain it and
resolve the decision with the requester before making that consequential change.
Once the trade-off is understood and explicitly decided, follow the decision.
Apply underlying feedback to equivalent in-scope code without expanding
unrelated scope; a local correction is not a blanket rule.

## Prepare the commit to be pushed

Follow [Published history](../../AGENTS.md#published-history) for commit
authorization, amend eligibility, and published-history protections. Local
checkpoint commits are useful while working, but squash this work's
unpublished checkpoints into the single commit to be pushed **before** running
`gauntlet-review`, using
[`commit-messages`](../../.agents/skills/commit-messages/SKILL.md).
Reuse the existing tip when there is already a single unpublished commit,
rather than creating an empty commit.

**Verify** a clean worktree, unchanged remote tip, and that the commit to be
pushed has the recorded tip to preserve as its parent. Push that exact
reviewed commit unchanged per
[Published history](../../AGENTS.md#published-history) and
[`gauntlet-review`](../../.agents/skills/gauntlet-review/SKILL.md). Validation
evidence reuse continues to follow
[`validate-change`](../../.agents/skills/validate-change/SKILL.md#scope-and-reuse);
the exact-commit requirement governs review approval.
