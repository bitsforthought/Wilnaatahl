---
name: fsharp-testing
description: >-
  Author or review F# tests using project testing standards.
---

# Author or review F# tests

Good F# tests verify observable behaviour through independent expectations,
whole-value structural equality, and clean, isolated fixtures. Read
[CODING_STANDARDS.md](../../../CODING_STANDARDS.md),
[general F# standards](../../../docs/standards/fsharp.md),
[shared testing standards](../../../docs/standards/testing.md), and
[F# testing standards](../../../docs/standards/fsharp-testing.md).

When authoring tests, follow `tdd` in vertical red/green slices at the approved
test seam (return any new seam decisions to the coordinator first). When
reviewing tests, check that assertions would fail against a plausible bug and
that generators reach the interesting edge cases rather than merely checking
that the suite passes.

Run the focused F# test target (`npm run fake "--" --target TestFSharp`, or see
[Build and Validation](../../../docs/build.md#commands)) and report contract
coverage, evidence paths, and unresolved concerns to the coordinator.
