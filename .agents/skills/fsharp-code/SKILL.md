---
name: fsharp-code
description: >-
  Apply F# coding, testing, and infrastructure standards when writing,
  modifying, or reviewing `.fs` application code, F# tests, `scripts/*.fsx`
  automation scripts, or the `package.json` script facade.
---

# F# code, tests, and infrastructure

Write functional-first, immutable F#. Start with
[CODING_STANDARDS.md](../../../CODING_STANDARDS.md) and
[general F# standards](../../../docs/standards/fsharp.md), then load only the
section matching the area you are changing.

## Production application code (`src/Wilnaatahl.Core/`, `src/Wilnaatahl.ECS/`)

Read [F# production standards](../../../docs/standards/fsharp-production.md)
for browser/Fable compilation and runtime rules.

## F# tests (`tests/Wilnaatahl.Core.Tests/`, `tests/Wilnaatahl.ECS.Tests/`)

Read [shared testing standards](../../../docs/standards/testing.md) and
[F# testing standards](../../../docs/standards/fsharp-testing.md). Verify
observable behaviour through independent expectations, whole-value structural
equality, and isolated fixtures.

- **Authoring:** follow `tdd` in vertical red/green slices at the approved test
  seam; return any new seam decisions to the coordinator before implementing.
- **Reviewing:** confirm assertions fail against plausible bugs and property
  generators reach edge cases.
- **Focused check:** run `npm run fake "--" --target TestFSharp` (see
  [Build and Validation](../../../docs/build.md#commands)).

## Infrastructure scripts (`scripts/*.fsx`) and `package.json` script facade

Read [infrastructure standards](../../../docs/standards/infrastructure.md).
When adding or changing behavioural script self-tests, also read
[shared testing standards](../../../docs/standards/testing.md) and
[F# testing standards](../../../docs/standards/fsharp-testing.md).

- Use [Build and Validation](../../../docs/build.md) for target selection and
  argument-forwarding syntax.
- Run `npm run selftest` for focused feedback (`npm run validate` runs the same
  self-tests in the full gate).
- Because scripts run on both Windows and Linux CI, record the host platform
  and mode you verified and note any unverified cross-platform smoke check.

## Handoff

Return changed files, design decisions, focused-check results (including
contract coverage for test changes), evidence paths, and unresolved concerns to
the coordinator. The coordinator owns full validation and completion review.
