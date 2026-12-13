# Stack recovery

Use the [implementation lifecycle](../../../../docs/agents/implementation.md)
for completion evidence,
[Published history](../../../../AGENTS.md#published-history) for pushed commits,
and [`gh-stack`](../../gh-stack/SKILL.md) for stack Git operations.

## Resume a stack run

**Reconcile** the coordinator's durable record (stack base, ticket, layer
branch, parent, PR, status, decisions, and completion evidence) against actual
Git state (`git status`, local branches, `gh stack view --json`) and GitHub PR
state. Resume unfinished work from repository state and recorded evidence rather
than assumptions about retained implementer conversation.

Require matching validation and `gauntlet-review` evidence for the exact
candidate SHA rather than trusting a status label or local commit alone; reuse
valid evidence under
[`validate-change`](../../validate-change/SKILL.md#scope-and-reuse). Inspect any
leftover temporary worktrees and preserve unfinished in-scope edits for the
responsible implementer instead of discarding or prematurely committing them.

## Verify publication

**Reconcile** what reached GitHub for the affected layer and stack; reuse
existing PRs and finish only missing operations (such as PR body formatting or
missing tracking). Restore absent `origin/<branch>` tracking; stop on partial,
diverged, or conflicting stack or remote configuration. Meet every
[publication check](../SKILL.md#complete-each-layer) before recording the layer
as published and advancing dependent work.

## Repair a lower layer

Fix the owning layer on its owning branch while preserving published history:

- **Unpublished owning layer:** squash its unpublished commits into one commit
  before review.
- **Published owning layer:** add a follow-up fix commit so collaborators can
  fast-forward normally; an initial single-commit PR does not authorize amending
  or rewriting published history. Rewrite a pushed commit only with explicit
  human approval or when the branch is known to be unshared.

Before rebasing already-published descendant layers, confirm the
[Published history](../../../../AGENTS.md#published-history) condition (explicit
human approval or confirming the affected descendant branches are known to be
unshared); otherwise stop and ask. Once confirmed (or for unpublished
descendants), **restack** affected descendant layers in that stack with
`gh stack rebase --upstack --remote origin` (following `gh-stack` Exit 3
recovery on conflicts). For each affected descendant layer, record its rebased
published tip as the squash boundary: preserve that history and squash only
later unpublished fix commits added after the rebase before review.

Require matching validation and `gauntlet-review` on each affected layer's exact
commit to be pushed before publishing the repaired layer and its rebased
dependants together.
