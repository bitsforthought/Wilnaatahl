---
name: implement-stacks
disable-model-invocation: true
description: Implement a ticketed spec as reviewable gh-stack PR stacks, coordinating concurrent agents on independent tickets and publishing each reviewed layer immediately.
---

# Implement a ticketed spec as stacks

You have an approved spec and its existing tickets. Your goal is to deliver the
spec as reviewable, published `gh-stack` PR stacks—one validated and reviewed
commit per layer PR (adding reviewed follow-up commits above published tips if
later repairs are needed).

If the spec has no tickets, **stop immediately** and tell the user to run
`/to-tickets` first.

Read the [implementation lifecycle](../../../docs/agents/implementation.md)
before starting. Use [`gh-stack`](../gh-stack/SKILL.md) for stack Git commands,
[issue tracker conventions](../../../docs/agents/issue-tracker.md) for reading
GitHub Issues, and [recovery guidance](references/recovery.md) when resuming
interrupted work, verifying partial publication, or repairing a lower layer.

## Model and boundaries

The tickets are not a list of steps; they form a **task graph** with blocking
relationships, which yields an active **frontier** of unblocked tickets ready to
pick up concurrently. Completing a ticket advances the frontier immediately:
dependent tickets become eligible as soon as their prerequisites are published
on their stack branch—intentionally earlier than tracker closure, which happens
when the layer PRs merge (include closing references in the PR body that
completes each ticket).

Keep three boundaries distinct:

- **Ticket:** a vertical slice of functionality (a tracer bullet cutting through
  the code) and the task-graph scheduling and dependency unit.
- **Layer:** one horizontal increment of a ticket's vertical slice—coherent,
  independently buildable, testable (tests accompany the changes they verify),
  and reviewable against its immediate parent, published as one PR.
- **Stack:** a linear chain of dependent PR layers rooted on the delivery base
  (`main` unless specified otherwise).

Communicate sparsely with subagents using **context pointers** (spec, tickets,
shared exploration notes, stack tips, and worktree paths) rather than repeating
information available via pointers. Run **implementer subagents** in the
background whenever multiple frontier tickets are ready for maximum concurrency,
routing F# core/ECS/`scripts/*.fsx` to `fsharp-implementer`,
TypeScript/React/Three.js/Vitest to `typescript-implementer`, substantial
documentation or writing work to `technical-writer`, and other work to direct
coordinator execution. Start fresh subagents for distinct scopes or reuse a
session when retained context helps.

You own the stack integration checkout, `gh-stack` branches, isolated temporary
ticket worktrees, validation, commits, `gauntlet-review`, publication, and a
durable session record (outside the repository) tracking every stack, ticket,
layer branch, parent, published SHA, PR URL, status (`pending`, `implementing`,
`awaiting-review`, `reviewed`, `published`, or `blocked`), design/ordering
decisions, and evidence paths. Implementers edit only their assigned worktree,
run focused checks, and return uncommitted changes with a **candidate** or
**blocked** report.

## Steps

1. **Read the task graph and prepare the integration checkout.** Read the spec
   and tickets to map blocking edges and the initial **frontier**. Derive each
   ticket's horizontal layers and stack plan automatically—separate stacks for
   independent dependency chains, extending a prerequisite's stack for dependent
   tickets, and serializing joined dependencies (such as independent `A` and `B`
   both blocking `C`) in a valid order you choose while still letting `A` and
   `B` run concurrently. For example, independent `A` alongside `B -> C` (three
   layers each) yields `[A1, A2, A3]` and `[B1, B2, B3, C1, C2, C3]`. Ask the
   user only for unresolved design decisions, missing test-seam approvals, or
   scope changes. Check `git status --short --branch` and `gh stack view --json`
   in the stack integration checkout (exit 2 means no stack yet when starting
   fresh); require a clean integration checkout (stop if dirty to preserve
   unrelated edits), fetch `origin`, and fast-forward the delivery base; stop on
   divergence or an unrelated existing stack.

2. **Explore shared context (optional).** When multiple tickets need shared
   codebase or external research, run a file-writing exploration subagent that
   saves Markdown notes in session storage outside the repository so
   implementers focus on building instead of repeating discovery.

3. **Dispatch frontier tickets in isolated worktrees.** For a ready frontier
   ticket's first layer, create an isolated temporary worktree branched from its
   prerequisite's published stack tip (or the delivery base when unblocked,
   including independent tickets that will later serialize into a joined stack).
   For a subsequent layer of the same ticket, start only after the previous
   layer is published, in a clean isolated worktree branched from (or reset to)
   that published tip. Establish the layer's branch name, immediate parent,
   scope, acceptance criteria, and approved seams before editing, then dispatch
   the specialist in the background with pointers and worktree path (or work
   directly for non-specialist scopes).

4. **Check candidate work and integrate onto the stack.** Verify each
   **candidate** report against actual worktree edits and focused evidence
   (returning omissions or fixes to the implementer; stop after two unresolved
   follow-ups or a **blocked** report, preserving uncommitted edits). Confirm
   the integration checkout is clean (stop if dirty to preserve unrelated edits)
   before positioning it on the target stack:
   - **Bottom layer of a new stack:** switch to `<delivery-base>` and run
     `gh stack init --base <delivery-base> <branch>`.
   - **Layer above a published parent:** switch to the target stack's recorded
     published parent branch, confirm `gh stack view --json` matches that stack
     and parent (avoiding exit 6 on a shared trunk or attaching to another
     stack), and run `gh stack top` and `gh stack add <branch>`.

   Apply the worktree's patch (`git diff` plus untracked in-scope files) onto
   the new layer branch. When concurrent work serializes onto a newer parent tip
   in a joined stack, apply or rebase it onto that parent and route any conflict
   resolution to the responsible implementer before gating.

5. **Validate, commit, and review the layer.** Apply
   [Validate, prepare, and review](../../../docs/agents/implementation.md#validate-prepare-and-review)
   and
   [Prepare the commit to be pushed](../../../docs/agents/implementation.md#prepare-the-commit-to-be-pushed)
   to the complete integrated layer, reviewing that exact finalized
   single-commit SHA against its immediate parent. Unresolved validation
   failures or review findings block publication; route accepted fixes to the
   implementer and re-gate before publishing. Preserve
   [Published history](../../../AGENTS.md#published-history) once pushed.

6. **Publish immediately and advance the frontier.** Confirm the integration
   checkout is on the layer branch and `gh stack view --json` matches the target
   stack and parent, with earlier layers published, no pending in-scope changes,
   and no `needsRebase`. Publish that exact reviewed commit unchanged via
   `gh stack submit --remote origin --auto --open`, without waiting for
   remaining layers, tickets, or stacks. Verify local/remote SHA agreement,
   `origin/<branch>` tracking, PR base matching the immediate parent, `OPEN`
   state, and non-draft status; on failure or mismatch, follow
   [publication recovery](references/recovery.md#verify-publication). Apply the
   PR body with [`pr`](../pr/SKILL.md) via `gh pr edit --body-file`, update the
   durable record, and immediately advance to the ticket's next layer and any
   newly unblocked **frontier** tickets.

7. **Clean up and stop.** Remove finished temporary worktrees once their stacks
   are verified. Stop after publishing the final layer PR—rely on per-layer
   gates rather than an extra combined all-stack gate; human review, merging,
   and post-merge cleanup are separate user-requested phases.
