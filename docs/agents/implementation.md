# Implementation lifecycle

This document is for the **coordinator**: the agent running `implement-pr`,
`implement-stacks`, `implement`, or `implement-spec`. Read it before starting
work. You assign edits, check the complete change, commit it, and organize its
review. An **implementer** makes assigned changes and runs focused checks. When
running `implement-pr` or `implement`, you may do that work yourself instead of
assigning it to another agent.

These rules adapt Matt Pocock's implementation skills without changing the
vendored files.

## Choose when to complete the review

| Skill              | Review is required for                                | Who changes Git state                                                                                                                           |
| ------------------ | ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `implement-pr`     | The complete single-PR change before publishing it    | You; implementers return uncommitted changes                                                                                                    |
| `implement-stacks` | Each layer before publishing it and starting the next | You; implementers edit isolated worktrees and return uncommitted changes                                                                        |
| `implement`        | The complete standalone task                          | You                                                                                                                                             |
| `implement-spec`   | The integration branch after all tickets are merged   | You own the integration branch; explicitly authorize ticket implementers to commit their work branches and merger agents to merge those commits |

Use the skill the user requested. Requesting `implement-spec` runs that workflow
rather than `implement-stacks`. Every commit to be pushed requires
`gauntlet-review` before push, regardless of why it was created—including
follow-up commits on an already-published branch, such as responses to human PR
feedback.

## Assign the work

Before assigning edits, identify the acceptance criteria, review base, and Git
owners in the table above. Assign each edit scope to one implementer.
Record the tip to preserve: the last-pushed commit, or the starting parent for
a new branch. For a tool-managed stack repair, use the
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

### Ticket branches in `implement-spec`

Keep its separate worktrees and merger agents. Require each ticket implementer
to pass its focused checks and commit its work before merging the latest integration
tip. After the merge, it must resolve conflicts, recheck the combined change,
commit fixes, and report the final commit from a clean worktree.
Merger agents merge only committed ticket work. If its worktree still has
uncommitted changes, return the ticket to its implementer. Ticket checks do not
replace validation of the complete integration branch.

## Validate, prepare, and review

Apply these steps to the complete task, layer, integration branch, or follow-up
change before pushing:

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
   changed content as required, squash unpublished work into a revised commit
   to be pushed (preserving published history), and run `gauntlet-review`
   again.
5. Push or declare completion only after validation passes, `gauntlet-review`
   accepts that exact commit SHA, and the worktree and remote tip checks pass.
   A local commit alone does not authorize publication.

The review is required even for small or instruction-only changes.
Stop and report **blocked** if a required check or review remains unresolved.

## Handling review feedback

Separate the requested outcome from its stated rationale. If experimental
evidence contradicts a premise affecting correctness or safety, explain it and
resolve the decision with the requester before making that consequential change.
Once the trade-off is understood and explicitly decided, follow the decision.
Apply underlying feedback to equivalent in-scope code without expanding
unrelated scope; a local correction is not a blanket rule.

## Prepare the commit to be pushed

Local checkpoint commits are useful while working, but squash this work's
unpublished checkpoints into the single commit to be pushed **before** running
`gauntlet-review`, using
[`commit-messages`](../../.agents/skills/commit-messages/SKILL.md).
Reuse the existing tip when there is already a single unpublished commit,
rather than creating an empty commit.

**Verify** a clean worktree, unchanged remote tip, and that the commit to be
pushed has the recorded tip to preserve as its parent (never rewrite published
history). Push that exact reviewed commit unchanged. Modifying, squashing, or
replacing the commit after review—even with an identical Git tree—creates a new
commit identity that requires a new `gauntlet-review` before push. Validation
evidence reuse continues to follow
[`validate-change`](../../.agents/skills/validate-change/SKILL.md#scope-and-reuse);
the exact-commit requirement governs review approval.

### Delivering a single PR

For small work supplied as a spec, ticket, approved plan, or session context,
use [`implement-pr`](../../.agents/skills/implement-pr/SKILL.md): prepare the
topic branch, wrap vendor `implement` with this lifecycle, finalize one
reviewed commit, and publish the PR.

### Delivering a ticketed spec as stacks

Use [`implement-stacks`](../../.agents/skills/implement-stacks/SKILL.md) when
delivering an approved spec and its existing tickets as reviewable `gh stack`
PRs. The coordinator derives reviewable layers automatically, schedules
eligible independent tickets concurrently in isolated worktrees, owns
state-changing Git operations and stack integration, and publishes each
validated and reviewed layer immediately before starting the ticket's next
layer.

### Adapting Matt Pocock's implementation skills

Replace the automatic `code-review` step in `implement` and `implement-spec`
with `gauntlet-review`. Do not run a second automatic Standards/Spec review.
An explicit user request for [`code-review`](../../.agents/skills/code-review/SKILL.md)
still runs that skill; its narrower output does not replace `gauntlet-review`.

For `implement` (including when wrapped by `implement-pr`), commit **before**
review. Its final commit instruction is already satisfied by the reviewed commit
to be pushed if no changes remain; do not create an empty extra commit. When
running `implement-pr`, continue through pushing that exact reviewed commit and
creating the PR rather than stopping at a local commit.

For `implement-spec`, override its early draft-PR step (opening a draft PR after
the first merge) and keep incomplete integration work local. Defer pushing and
creating the PR until the complete integration branch has been squashed into
the commit to be pushed, validated, and accepted by `gauntlet-review`. When a
PR is required, open it after that gate passes and keep tickets unresolved until
publication is complete. Assign accepted findings to its fresh remediation
implementer, then validate, squash unpublished fixes into the revised commit to
be pushed, and review the fixes. Individual tickets do not need full validation
or completion panels solely because they use specialized implementers.
Integration or conflict-resolution changes need validation and review results
for the changed content.

For a validation-only request, use `validate-change` on the existing change.
Do not start implementation, seam approval, commits, or a new completion review.
