---
name: typescript-code
description: >-
  Apply TypeScript coding and testing standards when writing, modifying, or
  reviewing React/Three.js frontend `.ts`/`.tsx` code or Vitest tests under
  `tests/typescript/`.
---

# TypeScript frontend code and tests

Start with [CODING_STANDARDS.md](../../../CODING_STANDARDS.md) and
[general TypeScript standards](../../../docs/standards/typescript.md), then
load only the section matching the area you are changing.

## Frontend application code (`src/`)

Read [TypeScript production standards](../../../docs/standards/typescript-production.md).
Keep domain and layout logic in F# and browser, DOM, React, or Three.js
adapters in TypeScript. Report required F# logic changes to the coordinator
rather than duplicating them in TypeScript.

## Vitest tests (`tests/typescript/`)

Read [shared testing standards](../../../docs/standards/testing.md) and
[TypeScript testing standards](../../../docs/standards/typescript-testing.md).

- **Authoring:** follow `tdd` in vertical red/green slices at the approved test
  seam; return any new seam decisions to the coordinator before implementing.
- **Reviewing:** confirm assertions use the right Vitest matcher for what is
  being proved, rely on independent expected values, and cover the full add,
  update, and remove lifecycle for reactive Koota subscriptions.
- **Focused checks:** run the targets in
  [Build and Validation](../../../docs/build.md#commands) (`TestTypeScript`,
  `TestKoota`, or `TestTypeScriptWithCoverage`).

## Handoff

Run the relevant focused checks and return changed files, contract coverage
(for test changes), evidence paths, and unresolved concerns to the coordinator.
The coordinator owns full validation and completion review.
