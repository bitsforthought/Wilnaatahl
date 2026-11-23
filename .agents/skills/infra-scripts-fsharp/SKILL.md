---
name: infra-scripts-fsharp
description: >-
  Apply Wilnaatahl infrastructure standards when changing build, CI, coverage,
  code generation, package commands, or `.fsx` infrastructure scripts; select
  focused self-tests and return validation evidence.
---

# Change infrastructure

1. Read [shared coding standards](../../../CODING_STANDARDS.md),
   [general F#](../../../docs/fsharp.md), and
   [infrastructure coding standards](../../../docs/infrastructure.md).
   Apply `fsharp-style` for `.fs`/`.fsx` edits.
2. Identify the changed repository-owned policy or observable effect, consumers,
   runtime/process boundary, and artifact ownership. Load the infrastructure
   guide's applicable sections before choosing an integration or test design.
   For tests, also read [shared testing](../../../docs/testing.md) and
   [F# testing](../../../docs/fsharp-testing.md) or
   [TypeScript testing](../../../docs/typescript-testing.md), including
   conditional references.
3. Use [build and validation](../../../docs/build.md) for command selection and
   forwarding syntax. For executable build/CI/coverage/codegen changes, run
   `npm run selftest` for focused feedback; the full validation target includes
   that aggregate. Record the actual platform/mode and result, including
   unavailable-platform evidence required by the infrastructure standards.
4. Return changed files, decisions, focused-check evidence paths, and unresolved
   concerns to the coordinator. The coordinator owns completion validation and
   review; do not duplicate its full gate or launch a review panel.
