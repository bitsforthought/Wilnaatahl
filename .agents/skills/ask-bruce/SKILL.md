---
name: ask-bruce
disable-model-invocation: true
description: Ask which Wilnaatahl skill or workflow fits your situation. A router over this repository's owned skills.
---

# Ask Bruce

This skill is the living design document and router for Wilnaatahl's owned
skills, showing how they fit together and where they join or override
[`/ask-matt`](../ask-matt/SKILL.md).

Before stating what a skill does or recommending a step be skipped, read that
skill's `SKILL.md`: the summaries here are for orientation only. For upstream
discovery, planning, and standalone engineering flows, start with `/ask-matt`.

## Wilnaatahl delivery flow

Most work starts in `/ask-matt` and crosses into Wilnaatahl's delivery flow
once a plan, spec, or ticket is ready to build. The
[implementation lifecycle](../../../docs/agents/implementation.md) defines the
coordinator, implementer, and Git ownership boundaries across these steps.

1. **Upstream planning (`/ask-matt`):** sharpen the idea, record glossary or
   ADR decisions, and produce a spec, tickets, or an approved bottom-up plan.
2. **Implementation:** pick the workflow matching the work's shape:
   - **`/implement-pr`**: deliver small work (from a spec, ticket, approved
     plan, or session context) as a single-commit PR, wrapping vendor
     `implement` with topic-branch preparation, validation, `gauntlet-review`,
     and PR publication.
   - **`/implement-stacks`**: orchestrate an approved spec and its existing
     tickets into reviewable `gh-stack` PR stacks, running eligible independent
     tickets concurrently and publishing each validated and reviewed layer
     immediately.
   - **`/implement`** (vendor standalone implementation loop) or
     **`/implement-spec`** (vendor multi-ticket spec on an integration branch):
     adapted by the implementation lifecycle when invoked directly. Across
     these workflows, the coordinator delegates scoped code changes to
     **`fsharp-implementer`** or **`typescript-implementer`**, drives
     **`/tdd`** in vertical red/green slices at approved seams (applying
     Wilnaatahl's testing standards for foundational F# primitives and the
     checked .NET ECS mock), and relies on **`fsharp-code`** and
     **`typescript-code`** for language and testing rules.
3. **Validation:**
   - **`validate-change`** checks acceptance criteria and runs the build, test,
     coverage, and lint gate (`npm run validate` locally;
     `npm run validate "--" --ci` for non-writing CI policy) with
     candidate-identity tracking and evidence reuse.
   - **`fsharp-refactor-findings`** resolves `fsharp-refactor` automatic
     rewrites, blocking in-scope `note:` advisories, and held-back suggestions
     while preserving browser/Fable semantics and permission gates for policy or
     out-of-scope changes.
4. **Commits:** unpublished checkpoints are squashed into the single commit to
   be pushed **before** completion review, and that exact reviewed commit is
   pushed unchanged.
   - **`commit-messages`** writes or revises commits with imperative subjects,
     explanatory body paragraphs, safe Git sequencing, and any agent attribution
     trailers required by the current tool.
5. **Completion review (overrides `/ask-matt`'s automatic `code-review`):**
   - **`gauntlet-review`** replaces the automatic `code-review` step in
     `/implement` (including via `/implement-pr`) and `/implement-spec`,
     reviewing every commit to be pushed (whether an initial PR commit or a
     follow-up commit such as human PR feedback) across Spec and Standards
     axes with diverse model providers when available.
   - Explicit requests for **`/code-review`** still run that skill directly,
     though its single-model output does not replace `gauntlet-review` for
     project completion.
6. **Publication (vendored skills):** included here to complete the delivery
   flow—**`gh-stack`** manages stacked branch creation, ordering, and
   submission; **`/pr`** shapes the pull request body.

## Post-merge maintenance

Both maintenance skills are user-invoked (`disable-model-invocation: true`) so
they carry zero permanent context load. Neither auto-classifies PRs versus
stacks or switches workflows on its own:

- **`/stack-sync`**: synchronize remaining unmerged layers of a **partially
  merged stack** without pruning merged branches or removing the registration.
  Delegates Exit 3 rebase-conflict recovery and `Sync aborted` handling to
  `gh-stack`, and restores an unrelated starting branch when done.
- **`/pr-cleanup`**: locally clean up either a **standalone merged PR** or a
  **fully merged stack** (specify which mode). Verifies merge state and
  local-commit ancestry before fast-forwarding the trunk, unstacking locally on
  the stack path, deleting verified local branches, and pruning stale
  remote-tracking refs.

## Underneath: model-invoked layer

Five model-invoked owned skills run underneath the delivery flow (alongside
`implement-pr`, `implement-stacks`, and `gauntlet-review` above). The agent
reaches for them automatically when their triggers match:

- **`fsharp-code`**: F# coding, testing, and infrastructure standards for
  production browser/Fable `.fs` code, F# tests, `scripts/*.fsx` automation
  scripts, and the `package.json` script facade.
- **`typescript-code`**: TypeScript coding and Vitest testing standards for
  React/Three.js frontend code while preserving F# ownership of domain and
  layout logic.
- **`fsharp-refactor-findings`**: strict-gate `fsharp-refactor` findings,
  browser/Fable evaluation checks, refactor precedence, and permission gates for
  policy or out-of-scope changes.
- **`validate-change`**: acceptance-criteria verification, local vs CI policy
  selection, candidate identity, and evidence reuse across handoffs.
- **`commit-messages`**: commit-message structure, staged-diff inspection, safe
  Git sequencing, and required agent attribution trailers.

## Upstream and standalone

Use **`/ask-matt`** for everything outside Wilnaatahl's owned delivery and
maintenance overlay: ideation and grilling, prototyping, issue triage, hard bug
diagnosis, background research, session retrospectives, shared vocabulary
references, and phase-boundary guidance.
