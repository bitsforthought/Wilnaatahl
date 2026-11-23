# Portable ECS contracts

Read this reference when changing or reviewing `Wilnaatahl.ECS.Tests`, alongside
[general F#](../fsharp.md), [shared testing](../testing.md), and
[F# testing](../fsharp-testing.md).

Keep conformance minimal: test reusable ECS mock/wrapper equivalence, not domain
or app/system behaviours belonging in Core.Tests. Run the same contract on both
backends. [ADR 0004](../adr/0004-portable-ecs-equivalence-tests.md) records the
rationale.

Koota is the behavioural standard even for surprising or buggy results.
Replicate its behaviour in the mock, document known bugs with issue links, and
constrain contracts to its supported surface: for example, object schemas,
not primitive trait values supported only by the mock.

Use `[<Fact>]` only. The portable harness invokes each method once without data
arguments, so theories and FsCheck are unsupported. Unquote quotations are also
unavailable; follow the operator assertions in [F# testing](../fsharp-testing.md#assertions).

Use shared infrastructure for platform differences, minimizing conditional
compilation in test bodies. Portable `captureExceptionMessage` assertions
cross-check byte-identical messages between `TestECS.fs` and `kootaWrapper.ts`.
Keep expected-message constants shared and independent of either implementation.
