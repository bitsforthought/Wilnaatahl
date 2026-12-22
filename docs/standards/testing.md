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

### Account for removed or weakened assertions

Whenever a change removes or weakens an existing test or assertion—such as
deleting a test case, loosening a numeric tolerance, or replacing an exact
comparison with a broader check—explicitly account for the lost guarantee in the
PR or review notes by doing one of the following:

- **Surviving replacement evidence:** point to the specific surviving test or
  assertion that still proves that behavioural guarantee.
- **Knowingly retired guarantee:** confirm that the guarantee itself was
  intentionally retired by the change's specification or requirements.

Do not leave removed or weakened assertions unexplained, and do not assume that
passing coverage thresholds mean an enduring contract is still verified.

### Explain non-obvious oracles, loops, tolerances, and fixtures

Valid independent oracles, sampling loops, numeric tolerances, literals, and
representative fixtures are welcome; do not reject a test merely because it uses
a loop or literal value. When any of these choices is non-obvious, make its
basis understandable through descriptive names, assertion messages, structure,
or a brief comment:

- **Independent oracles and tolerances:** state what property or formula the
  oracle checks and why the chosen tolerance is appropriate.
- **Sampling loops and bounds:** explain what domain the loop covers and why the
  step count or sample points are sufficient to exercise the invariant.
- **Fixtures and inputs:** explain what real scenario or edge case a
  representative fixture models when that role is not self-evident from its
  name or surrounding context.

Self-evident expectations, standard boundary values (such as empty, single, or
zero inputs), and concrete expected values or representative fixtures whose
intent is already clear from the test name, assertion message, or surrounding
fixture and styling context do not need extra commentary. Treat minor wording
polish on an already understandable expectation as a non-blocking
`Optional improvement`; reserve blocking findings for genuinely opaque oracles,
loops, tolerances, or fixtures whose soundness or independence cannot be
understood from the test and surrounding context.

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
