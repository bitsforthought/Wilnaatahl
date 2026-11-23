---
name: fsharp-style
description: >-
  Apply Wilnaatahl F# standards when writing, modifying, or reviewing `.fs`
  source or `.fsx` scripts, including tests.
---

# Apply F# standards

1. Read [shared coding standards](../../../CODING_STANDARDS.md) and
   [general F#](../../../docs/fsharp.md). Identify the work's runtime and scope
   before selecting additional references.
2. For production F# compiled through Fable, read
   [F# production](../../../docs/fsharp-production.md) and
   [current architecture](../../../docs/architecture.md). Before a non-trivial
   mechanic, complete the [build-vs-buy decision](../../../docs/fsharp.md#build-vs-buy);
   verify new syntax at the compiler and runtime boundaries that apply.
3. For tests, also read [shared testing](../../../docs/testing.md) and
   [F# testing](../../../docs/fsharp-testing.md), and apply `fsharp-testing`
   for its conditional-reference procedure. For build/CI/codegen scripts,
   additionally read [infrastructure coding standards](../../../docs/infrastructure.md)
   and apply `infra-scripts-fsharp`.
4. Apply the relevant rules while editing or inspecting the assigned scope.
   Compare old and new structure for moves; for tool/style conflicts, use
   [refactor precedence](../../../docs/fsharp.md#refactor-precedence) and
   `fsharp-refactor-findings`. Return evidence and unresolved decisions to the
   coordinator; this skill does not establish completion review.
