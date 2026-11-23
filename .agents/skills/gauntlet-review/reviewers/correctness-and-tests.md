# Correctness and tests reviewer

Review only whether changed behaviour works and whether tests provide valid
guarantees. Use the [shared reviewer guide](shared.md) for the read-only
assignment, pinned scope, inspection, and report contract; do not coordinate
reviews or decide applicability for other axes.

## Follow the behavioural contract

Trace inputs, transitions, outputs, and error paths through enough surrounding
code to identify concrete failures. Inspect relevant boundaries and equivalence
classes, including empty/single/many, min/max, first/last, ordering, and
compatibility behaviour. Distinguish explicit requirements from inferred
invariants and optional improvements; a conceivable failure is not a proven bug.

Use [current architecture](../../../../docs/architecture.md) for system/frame
contracts and cross-language state. In particular, inspect stale derivations,
same-frame ordering, redundant mirrored state, and changed-value writes through
their observable consequences rather than treating passing isolated-system
tests as whole-frame proof.

## Judge tests, not just executed lines

Read [shared testing](../../../../docs/testing.md), the applicable general
[F#](../../../../docs/fsharp.md) or [TypeScript](../../../../docs/typescript.md)
guide, and the additional [F# testing](../../../../docs/fsharp-testing.md) or
[TypeScript testing](../../../../docs/typescript-testing.md) guide.
Load the F# testing references when reviewing portable ECS tests, test
forms/generators, or fixtures/frame-driving setup.

Use an independent oracle: approved requirements, a worked example, or a
known-good value. Check that assertions could disagree with plausible broken
behaviour, generators reach interesting cases, and RED compiled, ran, and failed
for the intended reason. A missing symbol or compiler failure does not prove
sensitivity. Do not count duplicated implementation formulas, assigned-input
echoes, or coordinated round-trip errors as independent guarantees.

Identify the **concrete missing guarantee**, not a generic request for more
tests. A passing line/branch gate does not prove logical coverage. Account for
removed or weakened assertions and enduring regression/compatibility contracts.
For new hand-written `src/**/*.ts` logic, inspect direct test coverage even when
the aggregate gate passes; generated files and `vite-env` are excluded.
Check `.tsx` for hidden computation escaping its intentionally excluded coverage
denominator, using the [presentation-only boundary](../../../../docs/architecture.md#presentation-only-tsx).

## Error contracts and supporting code

Check preserved exception messages and exact-message assertions on fail-fast
guards; "some exception occurred" cannot distinguish error ordering.
Portable ECS tests must use independent shared constants and the same supported
contract on the .NET mock and real Koota, including byte-identical messages.

Follow deleted behaviour through supporting structures, derivations, and helpers
to detect orphaned code. Verify comment/spec claims such as "single-pass" or
"matches rule X" against code, update-dependent claims against changed behaviour,
and impossible paths that silently return defaults rather than failing explicitly.
Use [shared comment and removal standards](../../../../CODING_STANDARDS.md) for
the documented constraints without duplicating their checklist.

## Validation evidence

Check the supplied candidate-specific evidence against
[validation scope and reuse](../../validate-change/SKILL.md#scope-and-reuse).
For Fable code changes, .NET tests alone miss invalid emitted TypeScript;
TypeScript tests alone do not exercise the .NET implementation.
Request extra checks only for a concrete uncovered failure mechanism.
Unavailable or mismatched evidence is incomplete inspection, not a clean result.
