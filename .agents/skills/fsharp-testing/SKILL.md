---
name: fsharp-testing
description: >-
  Author or review Wilnaatahl F# tests: select runtime, assertions, test forms,
  generators, and fixtures with the applicable human standards.
---

# Author or review F# tests

1. Read [shared coding standards](../../../CODING_STANDARDS.md),
   [general F#](../../../docs/fsharp.md),
   [shared testing](../../../docs/testing.md), and
   [F# testing](../../../docs/fsharp-testing.md). Identify the changed contract,
   approved seam, and runtime. Apply `tdd` for authoring; return new seam
   decisions to the coordinator.
2. Load every reference whose condition applies:
   - When changing or reviewing `Wilnaatahl.ECS.Tests`, read
     [portable ECS contracts](../../../docs/testing/portable-ecs.md).
   - When adding or reviewing a theory, property, repeated facts, or a candidate
     invariant, read [test forms and generators](../../../docs/testing/fsharp-test-forms.md).
   - When constructing, changing, or reviewing setup, sample data, shared
     helpers, or frame-driving code, read
     [fixtures and test data](../../../docs/testing/fsharp-fixtures.md).
3. For authoring, implement one behavioural RED/green increment at the approved
   seam. For review, inspect assertion sensitivity and generator reach against
   an independent oracle, not just a passing suite.
4. Run the assigned focused checks and report contract coverage, evidence paths,
   and unresolved concerns. The coordinator owns completion validation/review.
