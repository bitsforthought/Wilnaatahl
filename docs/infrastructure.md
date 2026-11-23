# Infrastructure coding standards

These rules apply to build, CI, coverage, code generation, and package-command
infrastructure. Use them with [shared coding standards](../CODING_STANDARDS.md)
and [general F#](fsharp.md), including for infrastructure tests.
[Build and validation](build.md) owns operational commands, target selection,
and local/CI modes; this guide owns the code and test design rules.

## Language and structure

- **Use F# scripts through `fsi`.** Implement build/CI/codegen scripts as `.fsx`
  invoked through `dotnet fsi`, not `.mjs`/`.sh`/`.ps1`. F# is the project's
  lingua franca for logic, and FSI ships with the required .NET SDK.
- Apply [pure/impure separation](fsharp.md#declarative-pure-transformations) and
  [semantic naming](fsharp.md#names-declarations-and-visibility) to infrastructure.
  Names must describe actual scope and behaviour. Represent inputs and results
  with records or DUs rather than multi-purpose tuples or combinations of
  boolean flags.
- Follow [F# file naming](fsharp.md#names-declarations-and-visibility).
- **Structure by concern when a script grows.** Keep the top-level target graph
  easy to scan. Group parsing, process execution, test helpers, and target
  definitions into internal modules when they obscure one another. Use this
  readability criterion, not a line-count threshold. Apply
  [mechanical-move rules](../CODING_STANDARDS.md#keep-code-moves-mechanical)
  rather than combining a move with refactoring.
- **Use the CLR ecosystem.** Scripts may reference pinned NuGet packages through
  `#r "nuget: Package, x.y.z"`; these dependencies are build-time-only. Apply the
  [build-vs-buy decision](fsharp.md#build-vs-buy), including its YamlDotNet example,
  rather than defaulting to hand-rolled mechanics.

## Thin tool integrations

- Build scripts orchestrate tools; configuration owns rule policy. Before adding
  wrapper capabilities, identify the consumer and the repository requirement or
  observed tool limitation addressed. Do not produce reports without a
  consumer, duplicate a vendor's schema, or impose Git/solution prerequisites
  without that evidence.
- Validate repository-owned adapter inputs and experimentally demonstrated
  vendor failure modes. Silent fallback on malformed configuration may justify
  a thin preflight check, not freezing the tool's entire schema or rule catalog.
  Keep disposable probes as evidence, not permanent tests of dependency behaviour.
- When adding a compiler define, target, or build flavour, identify its restore
  graph and intermediate/output paths. Isolate incompatible artifacts before
  adding restoration, retries, or cleanup machinery. Verify that running one
  flavour leaves another's required artifacts intact, not merely that a repair
  command runs afterward.

## Behavioural self-tests

- Put self-tests in their own module, separate from implementation. When moving
  them, preserve the move mechanically and update the self-test runner to call
  that module.
- Apply [test-first evidence](testing.md#test-first-evidence) to each
  repository-owned policy or observable effect. State the concrete regression
  the failing test prevents before implementing it.
- Use the [independent-oracle contract](testing.md#observable-contracts). Walking
  the same declarations, target graph, or command table as the implementation
  proves only agreement with itself.
- Do not baseline exact help text, package-script strings, or generated target
  lists just to echo declarations. Test parsing, forwarding, side effects, exit
  status, or another consumer-visible contract. Pin wording only when its exact
  text is itself the contract.
- Retain [enduring regression and compatibility guarantees](testing.md#observable-contracts),
  not tests of migration history. Git records chronology.
- Do not commit experiments testing FAKE, npm, FSI, or another dependency's
  documented behaviour. Use a disposable probe to answer the question, keeping
  a repository test only for Wilnaatahl policy or an adaptation that can regress.

## FAKE target graphs

- Keep fixed graphs declarative and visible in target declarations. Prefer
  FAKE dependency/ordering operators over collections of tuple edges and loops.
  Generated edges are appropriate only for a genuinely data-driven target family.
- Declare the direct prerequisite explaining each edge. Add a redundant transitive
  edge only when the target independently requires that prerequisite and the
  edge preserves behaviour if the intermediate target changes.
- Choose the operator direction making the local group easiest to read; there
  is no repository-wide preference for `<==` over `==>`.
- Test repository invariants such as once-only preparation, required ordering,
  failure propagation, and stale-output rejection, without reproducing FAKE's
  scheduler in the expected result.

## Processes, portability, and cleanup

- Pass executable arguments as structured argument lists rather than shell
  command strings or chains. Centralize repeated invocation policy in one
  repository entry point, not copied flags or platform-specific variants.
- Distinguish developer-entered commands from commands inside npm scripts:
  Windows can parse them through different shells. Verify that actual boundary
  before documenting quoting or forwarding rules.
- Prefer runtime/framework facilities over assuming a named desktop or shell
  utility is installed. If platform branching is unavoidable, model the
  platform with one DU rather than independent booleans.
- Verify cross-platform/cross-shell claims in available host environments.
  Mark unavailable platforms unverified and record a concrete smoke check for
  the future CI workflow; mocks cannot prove shell behaviour.
- Treat repeated platform workarounds as a design signal. Investigate and fix
  the shared boundary before copying the workaround into more scripts or guidance.
- Scope temporary files/directories with `use`, `try/finally`, or a helper
  guaranteeing cleanup on both success and failure. Delete only paths owned by
  the active operation.
