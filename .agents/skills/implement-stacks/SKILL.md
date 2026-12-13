---
name: implement-stacks
description: >-
  Orchestrate an approved spec and its tickets into reviewable gh-stack PR
  stacks with concurrent independent ticket work and immediate per-layer
  publication. Use when delivering a ticketed spec as stacked PRs, or when
  resuming or repairing a partly implemented stack run.
---

# Implement a ticketed spec as stacks

Input: an approved spec and its existing approved tickets. Output: reviewable,
published `gh-stack` PR stacks—one validated and reviewed commit per initial
layer PR.

You are the coordinator. Read the
[implementation lifecycle](../../../docs/agents/implementation.md) for testing,
validation, commit preparation, and committed review before each push. Use
[`gh-stack`](../gh-stack/SKILL.md) for stack commands and branch ownership, and
[issue tracker conventions](../../../docs/agents/issue-tracker.md) when reading
GitHub Issues.

## Prerequisites and work boundaries

Require a spec and its existing approved tickets before planning or editing. If
the spec has no tickets, **stop immediately** and tell the user to invoke
`to-tickets` first. Never create tickets, invoke `to-tickets` automatically, or
silently substitute another workflow.

Keep the three work boundaries distinct:

- **Ticket:** the scheduling and dependency unit.
- **Layer:** a coherent, independently buildable, testable, and reviewable
  increment against its immediate parent, published as one PR. Preparatory
  layers are allowed without exposing complete user-visible functionality; tests
  accompany the changes they verify rather than being deferred to a later layer.
- **Stack:** a linear sequence of dependent PR layers rooted on the delivery
  base (`main` unless the spec or user specifies another base).

## Plan stacks and prepare

Derive reviewable layers and a dependency-respecting stack plan automatically
from the approved tickets. Skip plan mode and skip asking for a second approval
of mechanical layer boundaries or equivalent valid orderings; reserve user
questions for unresolved design decisions, missing test-seam approvals, or
material scope changes.

Group and order dependencies into linear stacks:

- Place independent dependency groups in separate stacks.
- Extend the prerequisite's stack chain for dependent tickets.
- Serialize joined dependencies (such as independent `A` and `B` both preceding
  `C`) in a valid dependency order chosen by the coordinator. Independent
  implementation work may still run concurrently before its PRs serialize onto
  the stack.

For example, when `A` is independent of `B` and `C`, `C` depends on `B`, and
each ticket has three layers, produce two stacks: `[A1, A2, A3]` and
`[B1, B2, B3, C1, C2, C3]`.

Establish each layer's intended branch name, immediate parent, scope, acceptance
criteria, approved seams, and executor **before** writing its changes. Build
each layer in place rather than implementing a monolithic change and splitting
it afterwards.

Run `git status --short --branch` and `gh stack view --json` in the
coordinator's stack integration checkout (distinct from the isolated temporary
ticket worktrees created for concurrent implementation). Exit 2 means no stack
on the current checkout when starting fresh; other errors stop preparation. For
a new run, require a clean integration checkout, fetch `origin`, and
fast-forward the local delivery base; stop on divergence or ambiguity. Existing
stacks being resumed must match the recorded run; ask before extending an
unrelated stack.

Maintain a durable coordinator record in session storage (outside the
repository) for every stack, ticket, and layer: stack identifier and base,
branch name, immediate parent, published tip SHA, PR number and URL, status
(`pending`, `implementing`, `awaiting-review`, `reviewed`, `published`, or
`blocked`), design and ordering decisions, and completion evidence paths.
Repository state and these records provide authoritative continuity regardless
of retained implementer context.

When resuming interrupted work, verifying partial publication, or repairing a
lower layer, read [recovery guidance](references/recovery.md) before proceeding.

## Schedule and assign work

- **Concurrency:** Execute eligible independent tickets concurrently in isolated
  temporary Git worktrees created by the coordinator, separate from the
  coordinator's stack integration checkout, including independent work whose
  final PRs serialize into a joined stack.
- **Sequential layers within a ticket:** Complete the current layer's
  validation, `gauntlet-review`, and publication before starting the ticket's
  next layer. Avoid speculative implementation above an unaccepted layer.
- **Dependent ticket eligibility:** Mark a dependent ticket eligible as soon as
  its prerequisite implementation is accepted and integrated onto its stack
  branch, without waiting for human PR approval or merging.
- **Ownership:** You own scheduling, isolated ticket worktrees, the stack
  integration checkout, final stack integration, lifecycle validation, commit
  preparation, `gauntlet-review`, publication, and durable progress records.
  Implementers own assigned edits and focused checks inside their assigned
  worktree and return uncommitted changes with a **candidate** or **blocked**
  report and evidence paths; they never compete over final stack branches.

Route each layer or edit scope to its specialist:

| Work                                                  | Executor                 |
| ----------------------------------------------------- | ------------------------ |
| F# core, ECS, and `scripts/*.fsx`                     | `fsharp-implementer`     |
| TypeScript, React, Three.js, and Vitest               | `typescript-implementer` |
| Other work, including instructions and infrastructure | `primary`                |

Choose fresh or reused implementer sessions by coordinator judgement; no
per-ticket or per-layer session policy is required. Ground every dispatch in
repository state, the assigned worktree path, acceptance criteria, approved
seams, and applicable lifecycle guidance.

## Complete each layer

1. **Prepare the worktree.** For a ticket's first layer, branch its isolated
   worktree from its prerequisite's accepted stack tip (or the delivery base
   when the ticket has no prerequisites, including independent tickets that will
   serialize into a joined stack). For a subsequent layer of the same ticket,
   start only after the previous layer is published, branching from that
   published tip. Record the parent tip to preserve.
2. **Assign and check the work.** For `primary`, work directly; otherwise
   dispatch to the specialist with the worktree path, task scope, acceptance
   criteria, approved seams, and lifecycle guidance. Compare the **candidate**
   report with actual changed files and focused evidence (including RED evidence
   for behavioural changes). Return omissions or fixes to the responsible
   implementer. After two unresolved follow-ups or a **blocked** report, stop,
   preserve incomplete work uncommitted, and record why.
3. **Integrate onto the stack.** Keep the coordinator's stack integration
   checkout distinct from isolated temporary ticket worktrees. Once the layer's
   stack parent is published (or using `<delivery-base>` for a stack's bottom
   layer), explicitly position the integration checkout on the target stack
   before running any `gh stack` command:
   - **Bottom layer of a new stack:** switch the integration checkout to
     `<delivery-base>` and run `gh stack init --base <delivery-base> <branch>`.
   - **Layer above a published parent:** switch the integration checkout to the
     target stack's recorded published parent branch and verify
     `gh stack view --json` matches the target stack and parent (avoiding exit 6
     on a shared trunk or attaching to another stack) before running
     `gh stack top` and `gh stack add <branch>`.

   Apply the isolated worktree's patch (`git diff` plus any untracked in-scope
   files) onto the newly created layer branch in the coordinator's integration
   checkout. When integrating concurrent work serialized onto a newer parent tip
   in a joined stack, apply or rebase it onto that parent and route any conflict
   resolution to the responsible implementer before gating.

4. **Validate, prepare, and review.** Apply
   [Validate, prepare, and review](../../../docs/agents/implementation.md#validate-prepare-and-review)
   and
   [Prepare the commit to be pushed](../../../docs/agents/implementation.md#prepare-the-commit-to-be-pushed)
   to the complete integrated layer—focused implementer checks alone are
   insufficient. Review that exact finalized single-commit SHA against its
   immediate parent. Unresolved validation failures or review findings block
   publication of the affected layer (stop and report **blocked** with failing
   checks, unresolved findings, and evidence paths); route accepted fixes to the
   responsible implementer and re-gate before publishing. Preserve
   [Published history](../../../AGENTS.md#published-history): the initial
   single-commit PR rule applies only to unpublished commits and never
   authorizes amending published commits.
5. **Publish immediately.** Switch the integration checkout to the layer's
   branch if needed and verify `gh stack view --json` matches the target stack
   and parent (avoiding exit 6 on a shared trunk or submitting another stack),
   with earlier layers published, no pending in-scope changes, and no
   `needsRebase`. Publish that exact reviewed commit via
   `gh stack submit --remote origin --auto --open`, unchanged and without
   waiting for the rest of the ticket, stack, or spec. Verify local/remote tip
   agreement on the exact reviewed commit SHA, `origin/<branch>` tracking, PR
   base matching the immediate parent, `OPEN` state, and non-draft status. If
   submission fails or any check is missing or mismatched, read
   [publication recovery](references/recovery.md#verify-publication) before
   proceeding. Write the PR body with [`pr`](../pr/SKILL.md) and apply it via
   `gh pr edit --body-file`. Record the publication SHA, evidence paths, and PR
   URL, then immediately advance to the next layer and any newly eligible
   dependent tickets.

## Finish and boundaries

Clean up finished temporary worktrees once their stacks are verified. Stop after
publishing the final requested layer PR. Human review responses, merging, and
post-merge cleanup are separately requested phases—do not wait for approval,
automatically monitor or act on human PR comments, or merge PRs (explicitly
directed feedback remains actionable in a later request).

Rely on the existing per-layer validation and review gates; do not assemble
independent stacks into a combined validation worktree or add an extra all-stack
gate. Use `origin` explicitly for stack submit and rebase. Leave repository
settings and unrelated Git configuration unchanged. Stop on a failed check,
unresolved review, conflicting state, or unavailable stacked PR support rather
than bypassing it. Record discoveries outside the approved tickets as follow-up
suggestions.
