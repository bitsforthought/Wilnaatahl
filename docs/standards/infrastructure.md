# Infrastructure standards

This guide describes coding and testing standards for Wilnaatahl's automation
scripts—specifically the F# scripts under `scripts/*.fsx` and the `package.json`
npm script facade that invokes them. It builds on
[CODING_STANDARDS.md](../../CODING_STANDARDS.md) and
[general F# standards](fsharp.md). For available build commands, targets, and
local vs. CI modes, see [Build and Validation](../build.md).

## Script language and organization

Wilnaatahl implements build, validation, and code-generation scripts as F#
`.fsx` scripts invoked through `dotnet fsi` rather than `.mjs`, `.sh`, or `.ps1`
files. F# is already Wilnaatahl's primary language for logic, and FSI ships
with the .NET SDK that every contributor already installs.

- **Keep scripts pure and well-typed:** Separate pure logic (argument parsing,
  policy decisions, graph construction) from side effects (running processes,
  reading or writing files). Model inputs and outcomes with records and
  discriminated unions instead of multi-purpose tuples or boolean flags, and use
  PascalCase file names (for example, `CheckCoverage.fsx`).
- **Group concerns as a script grows:** Keep the top-level FAKE target graph
  easy to scan. When parsing, process execution, target wiring, and self-tests
  start obscuring one another, separate them into internal modules so each part
  reads clearly.
- **Leverage NuGet packages on the CLR:** Unlike browser-compiled F# under
  `src/`, infrastructure scripts run on the .NET CLR and can pull pinned
  build-time NuGet packages with `#r "nuget: Package, x.y.z"`. Check for an
  established library before writing non-trivial parsers or formats by hand (see
  [Build vs. buy](fsharp.md#build-vs-buy)).

## Keeping tool wrappers thin

Infrastructure scripts orchestrate external tools (Fantomas, Prettier, Fable,
`fsharp-refactor`, Vitest, Playwright); each tool's own configuration file
defines its policy. Keep wrappers lean:

- **Add wrapper logic only for a real consumer or tool gap.** Avoid generating
  reports nothing reads, duplicating an external tool's configuration schema in
  F#, or inventing extra Git prerequisites without a concrete need.
- **Validate script inputs, not third-party internals.** A thin preflight check
  is warranted when a tool fails silently on malformed config (for example,
  checking that `fsharprefactor.json` parses before invoking `fsharp-refactor`,
  which otherwise silently falls back to defaults). Avoid freezing a tool's
  entire rule catalog in script code.
- **Isolate incompatible build outputs.** When adding a build target or compiler
  define (such as an E2E bundle alongside the regular production bundle), give
  it separate intermediate or output directories so running one build never
  corrupts another's outputs, rather than relying on cleanup or retry loops
  after the fact.

## Behavioural self-tests

Because `scripts/*.fsx` scripts are not compiled into a `.csproj`/`.fsproj`
xUnit test assembly, Wilnaatahl verifies script logic using
**behavioural self-tests**—lightweight F# test modules run directly by
`npm run selftest` (and included in `npm run validate`). For example,
`ValidateAgentDefinitions.fsx` runs self-tests against temporary fixture files
to verify that missing frontmatter, duplicate YAML keys, and vendored-skill
exclusions are handled as required.

- Place self-tests in their own module separate from implementation code and
  wire them into the `SelfTest` aggregate target.
- Test observable script behaviour—argument parsing, target ordering, file
  filtering, exit codes, and side effects—using independent expected results
  rather than mirroring the script's own declarations.
  - ✅ Prefer: invoking `parseArgs [| "--ci"; "--target"; "Format" |]` and asserting it rejects writing targets in CI mode.
  - ❌ Avoid: snapshotting the exact help text or asserting that a target list matches the exact list declared five lines above.
- Test Wilnaatahl's own policies and adaptations, not third-party tools'
  documented behaviour (no permanent tests simply verifying how npm, FAKE, or
  FSI works).

## FAKE target graphs

- **Express fixed graphs declaratively:** Prefer FAKE's dependency operators
  (`<==`, `==>`) directly in target declarations so the build graph can be read
  at a glance; generate edges dynamically only for genuinely data-driven target
  families. Choose whichever operator direction makes the local group easiest to
  read.
- **Declare direct prerequisites:** Connect each target to the immediate
  prerequisites it relies on. Add a transitive edge only when a target
  independently needs that prerequisite even if the intermediate target changes.
- **Test graph invariants, not FAKE's scheduler:** Verify build-graph invariants
  such as running source rewriting or each test suite only once, required target
  ordering, and failure propagation without re-implementing FAKE's scheduling
  engine in test assertions.

## Processes, cross-platform portability, and cleanup

Wilnaatahl builds and validates on both Windows and Linux (Ubuntu CI). Keep
process execution and temporary files predictable across both platforms:

- **Pass structured argument lists, never concatenated shell strings.**
  Centralize shared invocation wrappers rather than copying command strings or
  platform flags across scripts.
  - ✅ Prefer: passing `["run"; "fake"; "--"; "--target"; "FormatCheck"]` as structured arguments.
  - ❌ Avoid: building `"npm run fake -- --target " + target` and passing it to `cmd /c` or `sh -c`.
- **Watch Windows shell quoting boundaries:** Commands typed in PowerShell and
  commands run inside `package.json` npm scripts can be parsed by different
  shells on Windows. Test quoting and argument forwarding on the actual shell
  boundary before documenting it.
- **Prefer .NET APIs over external shell utilities.** Avoid assuming a specific
  shell tool (like `sed`, `rm`, or `cp`) is installed. When platform-specific
  behaviour is unavoidable, model the platform with one discriminated union
  (for example, `Windows | Unix`) rather than scattered booleans, and fix
  repeated platform workarounds at the shared boundary instead of copying them.
- **Clean up owned temporary files reliably:** Scope temporary files and
  directories with `use` or `try`/`finally` so cleanup runs on both success and
  failure, deleting only paths created by the active operation.
