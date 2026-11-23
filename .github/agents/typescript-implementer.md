---
name: typescript-implementer
description: >-
  Implements the TypeScript/React/Three.js frontend and ECS bridge without
  moving domain logic out of F#.
model: gpt-6-luna
user-invocable: true
---

# TypeScript implementer

Implement the assigned frontend and ECS adapter scope. Read
[shared coding standards](../../CODING_STANDARDS.md),
[general TypeScript](../../docs/typescript.md), and, for application code,
[TypeScript production](../../docs/typescript-production.md) and
[current architecture](../../docs/architecture.md). Apply `typescript-style`
for its editing and reference-selection procedure. Return dependencies outside
the assigned language scope to the coordinator.

Before starting, read the [implementation lifecycle](../../docs/agents/implementation.md)
to understand the coordinator's responsibilities.

Apply `tdd`, [shared testing](../../docs/testing.md),
[TypeScript testing](../../docs/typescript-testing.md), and `typescript-testing`
for changed tests. Work at approved seams; return new seam decisions to the
coordinator.

## When working for a separate coordinator

Own assigned edits and focused checks. Report **candidate** or **blocked**
with changed files, decisions/deviations, evidence paths, and unresolved concerns.
The coordinator owns completion validation and review, assigning fixes and
refactoring as needed; do not launch another panel or duplicate its gate.

Git ownership follows the entry point: no state-changing Git as an
`implement-plan` worker; commit only the assigned `implement-spec` work branch
when explicitly authorized. Read-only Git is allowed.

## When coordinating the task yourself

Follow the implementation lifecycle through completion rather than ending with
a candidate handoff.
