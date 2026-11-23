---
name: fsharp-style
description: >-
  Apply F# coding standards when writing, modifying, or reviewing `.fs` source
  or `.fsx` scripts, including tests.
---

# Apply F# standards

Write functional-first, immutable F# across production code, tests,
and build scripts. Start by reading
[CODING_STANDARDS.md](../../../CODING_STANDARDS.md) and
[general F# standards](../../../docs/standards/fsharp.md), then load the guide
matching the area you are changing:

- **Application code compiled through Fable (`src/Wilnaatahl.Core/`,
  `src/Wilnaatahl.ECS/`):** read
  [F# production standards](../../../docs/standards/fsharp-production.md).
- **F# tests (`tests/Wilnaatahl.Core.Tests/`, `tests/Wilnaatahl.ECS.Tests/`):**
  apply `fsharp-testing`.
- **Infrastructure scripts (`scripts/*.fsx`):** apply `infra-scripts-fsharp`.

When you finish editing or reviewing, return changed files, focused-check
results, and any unresolved design questions to the coordinator. This skill does
not run completion review.
