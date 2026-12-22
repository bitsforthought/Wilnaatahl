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
  mistakes. See
  [Explain non-obvious oracles, loops, tolerances, and fixtures](testing.md#explain-non-obvious-oracles-loops-tolerances-and-fixtures).
- **Logical coverage over line coverage:** Passing a line or branch threshold
  does not guarantee correctness. Check equivalence classes, boundary values
  (empty, single, many, min/max, first/last), and error paths. Identify the
  specific missing behavioural guarantee rather than asking for "more tests."
- **Preserved contracts:** See
  [Account for removed or weakened assertions](testing.md#account-for-removed-or-weakened-assertions),
  and verify that fail-fast guards assert exact exception messages (not merely
  that _some_ exception was thrown).
- **Coverage escape routes:**
  - `.tsx` files are intentionally excluded from the TypeScript coverage
    denominator. Verify they contain only hook, state, props, and style wiring—
    never domain or layout computation that belongs in F# or a tested `.ts`
    module.
  - New hand-written `src/**/*.ts` logic (outside generated files and
    `vite-env`) needs direct test coverage even when the aggregate coverage
    ratchet still passes.

## Trace producer, guarantee, and consumer boundaries

Type changes, relocated guards, mirrored state, and shared transforms can look
locally sound while breaking a downstream invariant or masking a missing
upstream constraint. Whenever a diff does any of the following, trace the
contract across its boundary:

- Narrows or widens a type (including optionality, query projections, or
  visibility of invariants).
- Adds, removes, or moves a runtime guard.
- Introduces or modifies mirrored or cached state.
- Introduces or reuses a transform or normalization across consumers that rely
  on distinct invariants (for example, reusing a clamped value both for visual
  scaling and for depth ordering).

For each triggered boundary, explicitly name:

1. **Producer:** where the value, query result, or state originates.
2. **Guarantee:** what invariant the producer actually enforces—through types,
   query constraints, or runtime validation.
3. **Relevant consumers:** each downstream caller or branch that reads the
   value, and the invariant it relies on.
4. **Concrete counterexample:** if a consumer relies on a stronger invariant
   than the producer guarantees, or if a downstream guard repeats or weakens an
   upstream guarantee, state a concrete input or state that breaks the consumer
   or demonstrates why the guard is unnecessary or misplaced.

Prefer strengthening the upstream producer or query boundary (see
[Constrain required traits at the Koota query boundary](typescript-production.md#constrain-required-traits-at-the-koota-query-boundary)
for a TypeScript example) over adding defensive downstream guards that hide
contract drift.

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
