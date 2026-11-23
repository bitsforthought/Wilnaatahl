---
name: typescript-testing
description: >-
  Author or review tests under tests/typescript/: choose Vitest environments,
  assertions, defaults, geometry checks, and reactive subscription cases.
---

# Author or review TypeScript tests

1. Read [shared coding standards](../../../CODING_STANDARDS.md),
   [general TypeScript](../../../docs/typescript.md),
   [shared testing](../../../docs/testing.md), and
   [TypeScript testing](../../../docs/typescript-testing.md).
2. Identify the changed contract, approved seam, and environment. Apply `tdd`
   when authoring; return new seam decisions to the coordinator.
3. For authoring, implement one behavioural RED/green increment. For review,
   inspect matcher suitability, independent expectations, and relevant
   subscription transitions against the documented contract.
4. Run the assigned focused checks using the [test commands](../../../docs/typescript-testing.md#commands).
   Report contract coverage, evidence paths, and unresolved concerns. The
   coordinator owns completion validation/review.
