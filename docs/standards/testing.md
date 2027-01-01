# Testing standards

This guide explains what makes a good test in Wilnaatahl, shared across both F#
and TypeScript. Use it alongside [CODING_STANDARDS.md](../../CODING_STANDARDS.md),
the general language guide ([F#](fsharp.md) or [TypeScript](typescript.md)), and
the language testing guide ([F# testing](fsharp-testing.md) or
[TypeScript testing](typescript-testing.md)).

## Test behaviour through independent expectations

Good tests exercise behaviour through intentional interfaces rather than
inspecting internal call counts or re-running production formulas to compute
expected values. Derive expected values from an independent source—a worked
example, a specification, or a known-good literal. When verifying that an API
passes a value through unchanged, compare the returned value directly against
the supplied input.

Every assertion should add an independent guarantee that would catch a plausible
bug:

- Remove redundant checks implied by a stronger exact assertion (for example,
  checking `list.Length = 2` right before asserting equality against a
  two-element literal), and avoid repeating identical assertions with no
  intervening state change.
- Cover equivalence classes, boundary cases (empty, single, many, min/max,
  first/last), and error paths for each changed behaviour. A passing line
  coverage threshold alone does not prove logical coverage.
- Keep tests for enduring guarantees, including regressions and compatibility
  behaviour, and remove tests whose only purpose was tracking an old migration
  (Git preserves history).

### Removing or weakening assertions

Deleting a test case, loosening a numeric tolerance, or replacing an exact
comparison with a broader check reduces what the test suite protects—even if
line coverage still passes. When a change removes or weakens an existing
assertion, explain why in the pull request description or review notes: either
point to the surviving test or assertion that still covers that behaviour, or
note that the requirement itself was intentionally retired.

### Making non-obvious test choices understandable

When a test's expected values, tolerances, sampling bounds, or fixtures are not
obvious at a glance, help future readers understand why the choice is sound
through clear names, assertion messages, test structure, or a brief comment:

- **Expected values and tolerances:** make clear what property or worked
  calculation an expected value comes from and why a numeric tolerance is
  appropriate—for example, noting that a `0.01` tolerance allows for
  floating-point rounding across a coordinate projection rather than hiding
  layout drift.
- **Sampling loops and bounds:** make clear what domain a loop sweeps and why
  its step count or sample points are enough to test the invariant—for example,
  explaining why sampling every half-degree around a full rotation catches a
  sign-flip discontinuity without testing every float.
- **Fixtures and inputs:** make clear what real scenario or edge case a fixture
  models when its name or surrounding setup does not already say so—for example,
  noting that a three-generation fixture with a remarriage exercises a specific
  edge-crossing case rather than being an arbitrary graph.

Skip extra commentary when the intent is already clear—standard boundary values
(such as empty, single, or zero inputs) and concrete expected values whose
purpose is obvious from the test name, assertion message, or surrounding context
speak for themselves.

## Which interfaces to test directly

### Public and foundational internal F# APIs

All public F# members should have direct tests covering edge cases. Foundational
internal primitives—such as the core operations of `FamilyGraph`—should also be
tested directly rather than relying solely on transitive coverage through higher
layers.

In F#, `internal` controls assembly visibility rather than whether a function is
worth testing directly: core internal modules are visible to `Wilnaatahl.Core.Tests`
via `InternalsVisibleTo` without making them public. Keep private helpers
private; do not widen visibility purely to write unit tests against trivial
helpers.

### The checked .NET ECS mock

Normally, tests avoid substituting mocks for owned code. Wilnaatahl makes one
deliberate exception for its .NET ECS mock (`TestECS.fs`), because
`Wilnaatahl.ECS.Tests` verifies the mock's behaviour directly against real Koota
(see [ADR 0004](../adr/0004-portable-ecs-equivalence-tests.md)). Even with that
mock, test observable world state and outcomes rather than internal mock
interactions.

## Shared test helpers

Before introducing a new test helper, search sibling test files and shared test
modules (`TestData.fs` in F#, shared helpers under `tests/typescript/`). Keep a
helper local to one file while only one test needs it, then move it to the
nearest shared module once a second file reuses it instead of copying setup
code.

## Test data and cultural respect

Never invent a Gitxsan Name, Wilp, or Pdeeḵ for filler test data—Names are
hereditary property. Use ordinary English nicknames (`Tinker`, `Sparks`,
`The Mayor`, `Lefty`, `Doc`) and opaque Wilp tokens (`"H"`, `"L"`, `"MM"`), and
avoid Gitxsan-sounding coinages or clan/animal imagery. A genuine Gitxsan
spelling that is itself the subject of a parser or localization test is not
filler.
