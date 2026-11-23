# F# testing standards

This guide explains how Wilnaatahl's F# tests are structured, written, and
organized across both test projects. It builds on
[CODING_STANDARDS.md](../../CODING_STANDARDS.md),
[general F# standards](fsharp.md), and [shared testing standards](testing.md).

## Choosing the test project

Wilnaatahl has two F# test projects with distinct roles:

- **`tests/Wilnaatahl.Core.Tests/`** runs on the .NET CLR against the .NET ECS
  mock and holds almost all domain, view-model, layout, and ECS system tests.
- **`tests/Wilnaatahl.ECS.Tests/`** verifies that the .NET ECS mock and the
  TypeScript Koota wrapper behave identically on both .NET and real Koota
  (compiled through Fable). Keep this suite focused on reusable ECS mechanics,
  not application or domain behaviour (see [Portable ECS tests](#portable-ecs-tests)
  below and [ADR 0004](../adr/0004-portable-ecs-equivalence-tests.md)).

## Assertions

Use [Unquote](https://github.com/SwensenSoftware/unquote) operators (`=!`, `<>!`,
`>!`, `<!`, `>=!`, `<=!`) for single-operator assertions. Reserve `test <@ expr @>`
for compound boolean expressions where splitting them hurts readability (note
that `test <@ ... @>` is unavailable in portable ECS tests).

Compare whole records, discriminated unions, tuples, and collections with
structural equality—including the `Ok`/`Some` wrapper—rather than projecting
individual fields or wrapping assertions inside a `match`:

```fsharp
// ✅ Prefer: single structural equality assertion against the expected value.
importJsonText json =! Error EmptyPeopleArray

// ❌ Avoid: manual match and partial field checks.
match importJsonText json with
| Error err -> err =! EmptyPeopleArray
| Ok _ -> failwith "expected error"
```

- **Opaque or unordered results:** Use a shared unwrap helper (`readBack`,
  `roundTrip`, `importOrFail`) for opaque types like `FamilyGraph`. Compare
  unordered collections as `Set` values rather than sorting lists or writing a
  custom "same elements" helper. A large expected literal is clearer than terse
  field projections.
- **Geometry types:** Assert `=! Vector3.FromComponents(x, y, z)` for `Vector3`,
  and `=! Line3.pos x y z` for frozen `Position` records rather than
  deconstructing tuples.
- **Exact exception messages:** For fail-fast guards and error paths, assert the
  exact message rather than merely checking that _some_ exception was thrown—
  that distinguishes error ordering when multiple guards can throw. Pin shared
  expected messages in constants (such as `TestInfra.relationValueUpdateEachError`)
  and assert with `captureExceptionMessage` (`message =! Some expected`).
- **Baselines and empty sequences:** For large records, define one minimal
  baseline and override per case with `{ baseline with Field = ... }`. Pass `[]`
  rather than `Seq.empty` when an empty `seq<_>` argument is expected.

## Test forms and property-based testing

In `Wilnaatahl.Core.Tests`, match the test form to the guarantee:

- **`[<Fact>]`** for a single scenario or boundary case.
- **`[<Theory>]`** for a fixed table of enumerated input/output cases (regardless
  of argument types). Before adding a third `[<Fact>]` that only varies one
  input, consider switching to a theory or property.
- **`[<Property>]`** (via FsCheck) for universal invariants—idempotence,
  round-trip/inverse laws, metamorphic relationships, or "only this field
  changes" guarantees.

When pairing a round-trip/inverse property with concrete tests, keep at least
one directional or wire-format example: coordinated mistakes in both directions
can pass a round-trip test while producing wrong output. (See
[Choosing properties for property-based testing](https://fsharpforfunandprofit.com/posts/property-based-testing-2/).)

### Writing effective `MemberData` and FsCheck properties

- **Typed `MemberData`:** Define `MemberData` sources as non-private module
  `let` bindings (so xUnit discovers them as public static members) using typed
  `TheoryData<...>` and `struct (...)` tuple rows instead of boxed `obj[]`
  arrays (see `TransformTests.fs` for examples).
- **Focused generators:** Draw collision-sensitive strings or names from a small
  shared pool so generators actually trigger collisions; unconstrained random
  strings almost never collide. Use bounded, NaN/infinity-free float generators
  with epsilon comparisons, leave seeds random (failures report replay seeds),
  and note any domain restriction in the property's doc comment.
- **FsCheck runtime and visibility:** FsCheck is .NET-only (`FsCheck.Xunit.v3`),
  and its F# API (`Gen`, `Arb`, `Prop`, `gen { }`, `==>`) requires
  `open FsCheck.FSharp`. When testing `internal` types, use `Prop.forAll` rather
  than exposing an internal type in a public property signature (`FS0410`).

## Fixtures, sample data, and frame-based tests

Organize test setup so each test stays isolated and easy to read:

- **Fixtures and isolation:** Use xUnit class fixtures (constructor setup with
  `IDisposable` teardown, as in `TrackingTests` and `PeopleTests`) when a group
  of tests shares repetitive setup, and simple module functions for lightweight
  setup. Follow the [shared mutable state guidance](../../CODING_STANDARDS.md#mutable-state-and-simplicity)
  so tests never leak state into one another.
- **Stable, reusable sample data:** Put recurring test shapes in `TestData.fs`
  and prefer dedicated test fixtures over application seed data. Parameterize
  varying values instead of closing over one entity, and reuse date helpers:
  - ✅ Prefer: `TestData.testPeopleAndParents`, `dragNodeTo node targetX`, and `TestData.on 1950 6 15`.
  - ❌ Avoid: `Initial.peopleAndParents`, helpers hardcoded to a single entity, or inline `Some (DateOnly(1950, 6, 15))` everywhere.
- **Wait for end states, not fixed frame counts:** When driving the ECS frame
  loop in tests, wait until the target condition holds with an upper bound and
  assert that the condition was reached (see `RunnerTests.runUntilSettled`):
  - ✅ Prefer: `runUntilSettled world maxFrames` (fails loudly if the condition is never reached).
  - ❌ Avoid: `for _ in 1..100 do runSystems world 0.1` (silently stops too early if animation timing changes).

## Test naming

Write descriptive sentence names capitalized normally, except when a name begins
with an exact camelCase identifier (for example,
`` `runSystems keeps redo history when a stray drag end arrives` ``). Name the
concrete condition and observable behaviour—not migration history, vague
metaphors ("wired", "gated", "threads"), or generic words like "the flag"—and
ensure the test body actually exercises the named property.

## Portable ECS tests

`tests/Wilnaatahl.ECS.Tests/` runs the same conformance suite against both the
.NET mock (`TestECS.fs`) and real Koota (`kootaWrapper.ts`) via Fable. Because
the portable harness has a narrower runtime surface than xUnit on .NET:

- **Koota is the behavioural standard**, even for surprising or buggy Koota
  behaviour. Match Koota in the .NET mock, link known bugs to their issue
  reports, and stick to Koota's supported surface (for example, object schemas
  rather than primitive trait values that only the mock accepts).
- **Use `[<Fact>]` only:** the portable harness invokes each test method once
  with no arguments, so `[<Theory>]`, FsCheck, and Unquote `<@ ... @>`
  quotations are unavailable. Use single-operator Unquote assertions (`=!`,
  `<>!`, etc.).
- **Share platform differences cleanly:** keep conditional compilation inside
  shared test infrastructure rather than scattering `#if` directives across test
  bodies, and assert byte-identical exception messages between `TestECS.fs` and
  `kootaWrapper.ts` using shared independent message constants.
