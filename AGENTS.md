# Copilot Instructions for Wilnaatahl

## Project overview

Wilnaatahl visualizes genealogical relationships of Gitxsan huwilp members with
a React/TypeScript frontend and F# core compiled through Fable.
Read the [current component map](docs/architecture.md#components-and-data-flow)
when locating application code.

## Contributor standards

Before authoring or reviewing code or contributor guidance, read
[CODING_STANDARDS.md](CODING_STANDARDS.md). It owns shared quality, source
hygiene, documentation ownership, and review-feedback constraints.

- For `.fs`/`.fsx`, including tests, read [general F#](docs/fsharp.md) and apply
  `fsharp-style`. For production F#, additionally read
  [F# production](docs/fsharp-production.md).
- For `.ts`/`.tsx`, including tests, read [general TypeScript](docs/typescript.md)
  and apply `typescript-style`. For production TypeScript/React/Three.js,
  additionally read [TypeScript production](docs/typescript-production.md).
- When authoring or reviewing any tests, additionally read
  [shared testing](docs/testing.md) and [F# testing](docs/fsharp-testing.md) or
  [TypeScript testing](docs/typescript-testing.md). Apply the language testing
  skill and all its triggered references. Test-only work does not load
  production-only language detail.
- Before changing build/CI/codegen infrastructure or the package-command facade,
  read [infrastructure coding standards](docs/infrastructure.md), apply
  `infra-scripts-fsharp`, and use [build guidance](docs/build.md) for commands.

### Gitxsan Terminology

Before naming domain concepts, read [GLOSSARY.md](GLOSSARY.md).
Before writing domain prose, identifiers, or English text, apply
[terminology and English standards](CODING_STANDARDS.md#domain-terminology-and-english).
When creating or editing domain definitions or ADRs, also read
[domain documentation procedure](docs/agents/domain.md).

### Architecture & Data Flow

Before changing application boundaries, ECS systems/traits, frame input, rendering
state, TSX logic, localization, or tests of those contracts, read
[current architecture](docs/architecture.md). Before changing language
responsibilities or state ownership, also read
[ADR 0001](docs/adr/0001-fsharp-shared-logic-typescript-adapters.md) and
[ADR 0002](docs/adr/0002-ecs-shared-state-ownership.md).

## Developer workflows

The supported npm command facade is defined in `package.json`. Use the README
for setup and common commands, and [build guidance](docs/build.md) for focused
targets, CI mode, parallelism, and argument-forwarding syntax.

## Agent skills

### Issue tracker

Before tracker operations, read [issue tracker procedure](docs/agents/issue-tracker.md).

### Triage labels

Before triaging, read [triage-label procedure](docs/agents/triage-labels.md).

### Domain docs

Before exploring domain concepts or decisions, read
[domain documentation procedure](docs/agents/domain.md).

### Agent documentation

Before editing `AGENTS.md`, agent definitions, skills, or guidance agents consume,
apply `writing-for-agents`. Human documentation ownership is defined in
[coding standards](CODING_STANDARDS.md#documentation-ownership).

## Keeping token cost down

Every tool call re-sends the context window. Keep the working context lean:

- **Delegate heavy investigation.** Route multi-file research or broad exploration
  to an `explore`/`research` subagent; return a summary instead of accumulating raw
  files in the main context.
- **Use the configured explore agent for broad read-only mapping.** Delegate
  bounded investigation such as locating implementations, mapping call sites,
  or summarizing unfamiliar subsystems before reading many files. Handle narrow
  lookups and tightly iterative debugging directly.
- **Prefer built-in `view`/`grep`/`glob** over `Get-Content`/`Select-String`/
`Get-ChildItem` for capped, structured output.
- **Read only what you need.** Use line ranges for large files; do not re-read
  files already in context.
- **Search narrowly.** Use targeted globs/searches and batch independent reads.
- **Assign one owner per edit scope and quality gate.** Executors own focused
  checks; designate one integration-validation and review owner. Reuse valid
  executor evidence rather than repeating its gate. Handoffs contain decisions,
  changed files, evidence paths, and unresolved findings, not transcripts.
- **Keep procedures in their owning skills.** Link instead of copying checklists
  into root instructions or dispatch prompts.
- **Preserve evidence before handoffs or compaction.** Maintain a session-local
  checkpoint with candidate/base identities, completed checks and result paths,
  decisions, open findings, and next action. Update after each review round;
  resume from evidence rather than rediscovering settled facts.

## Key Files & Directories

Use the [component map](docs/architecture.md#components-and-data-flow) and
[test runtime selection](docs/fsharp-testing.md#select-the-runtime).
Key entry points:

- `src/Wilnaatahl.Core/Model.fs`: domain model and family graph.
- `src/Wilnaatahl.Core/ViewModel/`: scene, layout, and vector math.
- `src/Wilnaatahl.Core/Traits/`, `Entities/`, `Systems/`: ECS application code;
  add systems to `Runner.fs` according to the architecture constraints.
- `src/Wilnaatahl.ECS/`: reusable ECS interfaces and Koota bindings.
- `src/ecs/`: TypeScript ECS wrapper, traits, rendering, and hooks.
- `src/react-components/` and `src/main.tsx`: React presentation.
- `src/generated/`: generated interop; follow
  [generation and import rules](docs/architecture.md#components-and-data-flow).
- `tests/Wilnaatahl.Core.Tests/`, `tests/Wilnaatahl.ECS.Tests/`, and
  `tests/typescript/`: use the language testing guides to choose the suite.
- `scripts/`: F# build/CI/codegen infrastructure.
- `specs/`: feature requirements and design explanations.

## Mandatory dev loop

Before implementing or dispatching through `implement-plan`, `implement`, or
`implement-spec`, read the [implementation lifecycle](docs/agents/implementation.md).
It owns completion-boundary selection, coordinator/executor responsibilities,
validation, candidate commits, review integration, and safe publication.
Apply `tdd` with the human testing standards and `validate-change` for evidence.
Specialized implementers return candidates; the coordinator owns completion.

At every completion boundary, invoke
[gauntlet-review](.agents/skills/gauntlet-review/SKILL.md) on all changes intended
for that PR. It assigns ordinary read-only subagents to one axis per fresh
session, with three model families for each applicable axis. Reviewers do not
launch nested panels. A local candidate commit is not completion or permission
to publish; follow the lifecycle for acceptance and publication.
Explicitly requested vendor `code-review` remains available and unchanged;
its narrower result does not replace project completion review.

### Delivering an approved plan

After plan approval, use `implement-plan`: one reviewed, committed `gh stack`
layer and PR per step. The primary session owns state-changing Git operations
and publishes each accepted layer before starting the next.
An explicitly requested `implement-spec` instead uses its integration branch
and the shared completion lifecycle.

Write plans bottom-up. Every step must stand alone, leave the repository green,
and name its branch, acceptance criteria, and executor (`fsharp-implementer`,
`typescript-implementer`, or `primary` for work outside their scopes).

## Committing and source hygiene

Before pushing completed work, follow the
[lifecycle's squash step](docs/agents/implementation.md#squash-before-pushing)
for unpublished review checkpoints and publication verification.
Before revising pushed history, read
[published-history safeguards](CONTRIBUTING.md#published-history).
Before editing source, apply
[source hygiene](CODING_STANDARDS.md#source-hygiene).
Use `commit-messages` when creating, revising, or reviewing a commit message.

## Repository administration

Before any repository configuration change or resolving a blocked push/merge,
read [administration safeguards](CONTRIBUTING.md#repository-administration-and-security).
This is not authorization to change settings; obtain the required human approval.

## When to use which skill or agent

| Work                                      | Use                                                                                           |
| ----------------------------------------- | --------------------------------------------------------------------------------------------- |
| F# core implementation                    | `fsharp-implementer` agent                                                                    |
| Any `.fs`/`.fsx` edits or F# idiom review | `fsharp-style`                                                                                |
| F# test authoring/review                  | `fsharp-testing`                                                                              |
| TypeScript/React/Three.js implementation  | `typescript-implementer` agent and `typescript-style`                                         |
| TypeScript test authoring/review          | `typescript-testing`                                                                          |
| Build/test/coverage evidence              | `validate-change`                                                                             |
| Refactor findings or strict-gate failures | [fsharp-refactor-findings](.agents/skills/fsharp-refactor-findings/SKILL.md)                  |
| Project completion review                 | [gauntlet-review](.agents/skills/gauntlet-review/SKILL.md), ordinary read-only axis reviewers |
| Explicit vendor review request            | Unchanged `code-review` skill                                                                 |
| Build/CI/codegen or package facade        | `infra-scripts-fsharp`                                                                        |
| Commit messages                           | `commit-messages`                                                                             |
| Approved-plan implementation              | `implement-plan`                                                                              |
| Standalone merged-PR cleanup              | `pr-cleanup`                                                                                  |
| Partially merged-stack synchronization    | `stack-sync`                                                                                  |
| Fully merged-stack cleanup                | `stack-cleanup`                                                                               |
| Agent-facing documentation                | `writing-for-agents`                                                                          |

Path-scoped instructions apply when their `applyTo` patterns match changed files.
Set `excludeAgent` to `code-review` or `cloud-agent` when appropriate. If a
relevant skill does not auto-load, load it explicitly using the table and agent
definition rather than treating missed invocation as an exemption.
