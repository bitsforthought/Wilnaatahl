---
name: typescript-testing
description: >-
  Author or review Vitest tests under tests/typescript/ using project testing
  standards.
---

# Author or review TypeScript tests

Read [CODING_STANDARDS.md](../../../CODING_STANDARDS.md),
[general TypeScript standards](../../../docs/standards/typescript.md),
[shared testing standards](../../../docs/standards/testing.md), and
[TypeScript testing standards](../../../docs/standards/typescript-testing.md).

When authoring tests, follow `tdd` in vertical red/green slices at the approved
test seam (return any new seam decisions to the coordinator first). When
reviewing tests, check that assertions use the right Vitest matcher for what is
being proved, rely on independent expected values, and cover the full add,
update, and remove lifecycle for reactive Koota subscriptions.

Run the focused test targets documented in
[Build and Validation](../../../docs/build.md#commands) (`TestTypeScript`,
`TestKoota`, or `TestTypeScriptWithCoverage`) and report contract coverage,
evidence paths, and unresolved concerns to the coordinator.
