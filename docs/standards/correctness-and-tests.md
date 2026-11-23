# Correctness and test adequacy standards

This guide describes what contributors and reviewers look for when checking that
changed behaviour works and that tests provide meaningful guarantees. Apply it
whenever a change affects executable behaviour, configuration, or tests; consult
[shared testing](testing.md) and the language testing guides
([F#](fsharp-testing.md), [TypeScript](typescript-testing.md)) for detailed
testing conventions.

## Prioritize test adequacy

Solid tests are the highest-leverage defence against regressions. Focus review
effort primarily on whether the test suite genuinely proves the changed
behaviour:

- **Independent oracles:** Expected values should come from requirements,
  worked examples, or known-good literals—not from re-running the production
  formula, echoing assigned inputs, or relying on coordinated round-trip
  mistakes.
- **Logical coverage over line coverage:** Passing a line or branch threshold
  does not guarantee correctness. Check equivalence classes, boundary values
  (empty, single, many, min/max, first/last), and error paths. Identify the
  specific missing behavioural guarantee rather than asking for "more tests."
- **Preserved contracts:** Verify that removed or weakened assertions are
  explained rather than silently dropped, and that fail-fast guards assert exact
  exception messages (not merely that _some_ exception was thrown).
- **Coverage escape routes:**
  - `.tsx` files are intentionally excluded from the TypeScript coverage
    denominator. Verify they contain only hook, state, props, and style wiring—
    never domain or layout computation that belongs in F# or a tested `.ts`
    module.
  - New hand-written `src/**/*.ts` logic (outside generated files and
    `vite-env`) needs direct test coverage even when the aggregate coverage
    ratchet still passes.

## High-leverage cross-cutting pitfalls

Rather than hand-tracing every line of production code that unit tests already
cover, focus direct code inspection on integration boundaries that isolated unit
tests commonly miss:

- **Frame ordering and same-frame input:** Changes to ECS systems in `Runner.fs`
  can introduce one-frame lag or ordering bugs that isolated system tests do not
  see. Check whole-frame tests through `runSystems` when system ordering or
  intent handling changes (see [architecture](../architecture.md)).
- **Stale derived state and redundant mirrors:** Check that state already
  queryable from the ECS world is derived where consumed rather than mirrored in
  a cached trait that can drift out of sync.
- **Cross-backend ECS equivalence:** Changes touching `TestECS.fs` or
  `kootaWrapper.ts` must preserve the same supported contract and byte-identical
  exception messages across both the .NET mock and real Koota.
- **Silent fallbacks on impossible paths:** Verify that unreachable branches
  fail loudly (for example with `failwith`) rather than returning plausible
  default values.
