# F# testing standards

Use these rules alongside [shared testing](testing.md),
[general F#](fsharp.md), and [shared coding standards](../CODING_STANDARDS.md).
They apply to authors and reviewers. Production-only F# references are not
needed for test-only work.

## Select the runtime

- `Wilnaatahl.Core.Tests` contains .NET-only domain, view-model, and app/system
  tests against the ECS fake. Most tests belong here.
- `Wilnaatahl.ECS.Tests` contains minimal mock/wrapper conformance on both .NET
  and real Koota through Fable. When changing or reviewing this suite, read
  [portable ECS contracts](testing/portable-ecs.md) for the supported surface,
  Fact-only harness, assertion restrictions, and exception-message equivalence.

## Assertions

Use Unquote operators (`=!`, `<>!`, `>!`, `<!`, `>=!`, `<=!`) for single-operator
assertions. Reserve `test <@ expr @>` for complex multi-operator booleans whose
separate assertions reduce readability; it is unavailable in portable tests.

Compare whole records, DUs, tuples, and collections with structural equality,
including the `Ok`/`Some` wrapper. Prefer an expected literal to projections,
field-by-field checks, or an inline success/error `match` around assertions:

```fsharp
importJsonText json =! Error EmptyPeopleArray
```

For partly comparable results, such as an opaque `FamilyGraph`, or unordered
output, use a shared unwrap-or-fail helper (`readBack`, `roundTrip`,
`importOrFail`). Compare unordered collections as sets, not sorted lists or a
custom "same elements" helper. A large expected literal is preferable to terse
projections. For `Vector3`, assert `=! Vector3.FromComponents(x, y, z)`; for
frozen Position records, use `=! Line3.pos x y z`, not deconstructed tuples.

Fail-fast guards and error paths must assert the exact exception message, not
only that an exception occurred. Pin shared expected messages in a constant,
such as `TestInfra.relationValueUpdateEachError`, and use
`captureExceptionMessage` with `message =! Some expected`. This distinguishes
error ordering and paths that both throw.

For large records, define one minimal/`Empty` baseline and use
`{ baseline with Field = ... }` per case. Pass `[]`, not `Seq.empty`, for an empty
`seq<_>` argument.

## Select a test form

In Core.Tests use `[<Fact>]` for one scenario/boundary, `[<Theory>]` for enumerated
equivalence classes, and `[<Property>]` for universal invariants. Before a third
fact varying one argument, consider a theory or property; justify keeping
separate facts in a comment or review notes. Portable conformance uses the
[Fact-only exception](testing/portable-ecs.md).

When adding or reviewing a theory, property, repeated facts, or a candidate
invariant, read [test forms and generators](testing/fsharp-test-forms.md) for
discovery, directionality, generator quality, and F# visibility constraints.

## Fixtures and names

When constructing, changing, or reviewing test setup, sample data, shared
helpers, or frame-driving code, read [fixtures and test data](testing/fsharp-fixtures.md).
[Shared test data rules](testing.md#test-data) apply to every fixture.

Capitalize test sentences except those starting with an exact camelCase
identifier: `` `runSystems keeps redo history when a stray drag end arrives` ``.
Correct names in files already being edited rather than sweeping unrelated
files. Name concrete behaviour, not provenance or migration history. Avoid
metaphors such as "threads", "gated", or "wired"; state the condition and result
instead of calling an argument "the flag". The body must demonstrate the named
property, not merely a special case.
