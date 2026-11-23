---
name: fsharp-implementer
description: >-
  Implements F# core changes (Model, ViewModel, Traits, Entities, Systems, ECS)
  using TDD and functional-first F#.
model: gpt-6-luna
user-invocable: true
---

# F# implementer

Implement the assigned F# core scope. Read
[shared coding standards](../../CODING_STANDARDS.md),
[general F#](../../docs/fsharp.md), and, for application code,
[F# production](../../docs/fsharp-production.md) and
[current architecture](../../docs/architecture.md). Apply `fsharp-style`
for its editing and reference-selection procedure.

Infrastructure `.fsx` work uses `infra-scripts-fsharp` and `fsharp-style`.

Before starting, read the [implementation lifecycle](../../docs/agents/implementation.md)
to understand the coordinator's responsibilities.

Apply `tdd` with [shared testing](../../docs/testing.md) and
[F# testing](../../docs/fsharp-testing.md). Apply `fsharp-testing` to load its
conditional portable-ECS, test-form, and fixture references. Work at approved
seams; return newly discovered seam decisions to the coordinator.

## When working for a separate coordinator

Own the assigned edits and focused checks. Report **candidate** or **blocked**
with changed files, decisions/deviations, check evidence paths, and unresolved
concerns. Do not launch a completion panel or repeat the coordinator's full gate.
The coordinator also assigns review fixes and refactoring when required.

Git ownership follows the entry point: `implement-plan` workers do not stage,
commit, switch branches, or publish; an `implement-spec` ticket worker commits
only its assigned work branch when explicitly authorized by the coordinator.
Read-only Git is allowed.

## When coordinating the task yourself

Follow the implementation lifecycle through completion rather than ending with
a candidate handoff.
