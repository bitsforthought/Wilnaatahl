# Coding standards

These are the contributor rules for Wilnaatahl. They apply to production code,
tests, scripts, and their documentation unless a section states a narrower scope.
[CONTRIBUTING.md](CONTRIBUTING.md) covers proposing changes, validation, review,
and licensing.

## Find the applicable guidance

Read the shared rules below and the general guide for each language you change.
Test work follows **both** the general language guide and the additional testing
guidance; production-only references are not prerequisites for test-only work.

| Work                                                               | Additional standards                                                                                                                                                     |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| F# source or scripts, including tests                              | [General F#](docs/fsharp.md)                                                                                                                                             |
| TypeScript or TSX, including tests                                 | [General TypeScript](docs/typescript.md)                                                                                                                                 |
| Production F#                                                      | [F# production](docs/fsharp-production.md)                                                                                                                               |
| Production TypeScript, React, or Three.js                          | [TypeScript production](docs/typescript-production.md)                                                                                                                   |
| Any tests                                                          | [Shared testing](docs/testing.md), then [F# testing](docs/fsharp-testing.md) or [TypeScript testing](docs/typescript-testing.md), including their conditional references |
| Application boundaries, ECS behaviour, or tests of those contracts | [Current architecture](docs/architecture.md); ADRs record the rationale                                                                                                  |
| Build, CI, code generation, or package commands                    | [Infrastructure coding standards](docs/infrastructure.md); [build and validation](docs/build.md) owns operational commands                                               |
| Commit messages                                                    | [Commit-message conventions](CONTRIBUTING.md#commit-messages)                                                                                                            |

## Domain terminology and English

Before naming domain concepts, read [GLOSSARY.md](GLOSSARY.md) for canonical terms
and definitions. Use the correct Gitxsan plurals rather than appending `s`: a
`Map<WilpName, Wilp>` keyed by Wilp name is `HuwilpByName`, not `WilpsByName`.

Sim Algyax (Gitxsanimx) is **not** a Canadian language. The Gitxsan nation precedes
Canada by more than 10,000 years; do not frame the language or people as Canadian.
Avoid the word **"band"** in code, comments, and specs: its legal meaning under
Canada's _Indian Act_ does not apply here and invites confusion. Prefer **"group"**
or a more precise domain term.

Use Canadian English in authored English text unless instructed otherwise:
`prioritize`, not `prioritise`; `colour` and `behaviour`, not `color` and `behavior`.
Preserve established identifiers, API names, and quoted text. This convention
does not apply to Sim Algyax/Gitxsanimx text.

Use precise, culturally sensitive technical terms: "browser APIs", "DOM
references", or "Three.js rendering" rather than "native". Preserve
library-defined identifiers such as Fable's `nativeOnly`.

## Source hygiene

Source files use LF line endings and spaces, never tabs, for indentation.
`.editorconfig` and `.gitattributes` enforce this. Let the formatters own layout:
Fantomas for `.fs`/`.fsx`, Prettier for `.ts`/`.tsx` and other supported files.
See [build commands](docs/build.md#commands) for formatting without refactoring.

## Keep code moves mechanical

When relocating existing code, preserve its named functions, helper boundaries,
declaration order, and useful explanatory comments, including doc comments
directly attached to moved declarations. A move should be easy to review as the
same code in a new home.

Do not combine relocation with inlining, restructuring, renaming, reordering,
or comment deletion unless the task explicitly requires that separate refactor
or the original text is no longer correct. Compare the old and new forms before
declaring the move complete; checking only that the implementation still behaves
correctly can miss deliberately preserved structure and explanation.

## Name values by their role

Name a literal or positional argument when its role is not clear at the use site.
This matters especially for:

- ordered constructor/function arguments whose parameter names are hidden;
- booleans whose effects cannot be inferred from `true` or `false`;
- units, thresholds, time steps, coordinates, dimensions, and projection values;
- fixture inputs repeated in assertions that verify forwarding or decomposition;
- constants used more than once in a formula.

Use the narrowest useful scope: a local binding beside one call is preferable to
a file-level constant used nowhere else, while avoiding duplicate constants in
multiple places. Name the value's semantic role, not its spelling, and verify
that the name is mathematically and dimensionally true. The same literal serving
two roles needs two bindings: `0.5` can be an NDC-to-unit scale and an origin
offset, distinct concepts whose values happen to match.

Add a comment when the name cannot explain why the value was chosen, such as a
frame delta representing 60 FPS or a tolerance derived from an external
specification. Do not extract literals whose meaning is already obvious from
the operation or contract; naming should expose hidden meaning, not add
indirection.

**TypeScript**

```ts
// ❌ The constructor gives no clue what each number means.
const camera = new PerspectiveCamera(55, 1, 0.1, 100);

// ✅ Each positional input names its role.
const verticalFieldOfViewDegrees = 55;
const aspectRatio = 1;
const nearClippingPlane = 0.1;
const farClippingPlane = 100;
const camera = new PerspectiveCamera(
  verticalFieldOfViewDegrees,
  aspectRatio,
  nearClippingPlane,
  farClippingPlane
);
```

**F#**

```fsharp
// ❌ The unit and role of this value are hidden.
runSystems world (1.0 / 60.0)

// ✅ The name and expression explain the role and exact value.
let frameDeltaSeconds = 1.0 / 60.0
runSystems world frameDeltaSeconds
```

In tests, also apply [test data and observable contracts](docs/testing.md).

## Mutable state and design necessity

Shared mutable state is a last resort, not a performance default. Keep mutable
working values local to a call or owned by an explicit instance. Module-level
scratch objects and caches hide data flow and prevent reentrancy even in
synchronous, single-threaded code; speculative allocation savings do not justify
sharing them. Shared mutable test state is permitted only when required by the
test framework or browser harness, with explicit isolation and cleanup.

Application shared state follows [ECS ownership](docs/architecture.md#state-ownership).
Do not move scratch values into the ECS to evade the constraint above.

Before hardening a new abstraction or failure-handling subsystem, ask whether
ownership, isolation, existing tooling, or deletion removes the problem.
Use the smallest sufficient resolution. Judge unnecessary machinery by its
concrete maintenance or failure cost, not an alternative design preference or
its ability to detect a hypothetical mistake.

## Remove dead supporting code

Remove unused overloads, unreachable branches, and orphaned helpers. Removal
must be deep: when deleting a function, also delete the data structures,
derivation logic, and helper types that exist solely to serve it. Search every
reference before declaring the removal done. If removal causes a compile error,
fix the root cause rather than retaining dead code as a workaround.

## Write comments that stay true

Comments create dependencies the compiler cannot check. A comment that names a
caller, test, downstream consumer, or unrelated type can silently rot when that
other code changes; describe the local contract so the comment stays true for as
long as the declaration does.

Every comment creates review work: a human must fact-check it against the code.
Default to no comment. Spend that attention on constraints, rejected alternatives,
non-obvious consequences, or external contracts the code cannot express clearly.
Comment consequential, non-obvious constraints by stating the failure prevented
and why the simpler-looking alternative is wrong; usually one or two sentences
suffice.

Before writing a comment, ask:

1. **Does the code already say this?** If it narrates the next few lines, improve
   names or structure instead.
2. **Does this belong here?** Put a shared mechanism on its declaration and an
   architectural principle in [current architecture](docs/architecture.md), not
   at each call site.
3. **Would one sentence do?** Length is not thoroughness; every sentence creates
   another claim a reviewer must verify.

- **Describe the contract, not the consumer.**
  - ✅ `Member1 and Member2 are source person ids; no ordering invariant is imposed.`
  - ❌ `Member1 and Member2 are reordered later by Couple.create.`
  - An illustrative example naming a downstream caller is still a consumer
    reference. State the property abstractly.
- **Keep test knowledge out of production comments.**
  - ✅ `The message prefix is the cross-backend contract.`
  - ❌ `TrackingTests M14 asserts StartsWith on this message.`
- **Describe omissions directly.** Say which source fields have no representation;
  do not justify their absence by naming the consumer that ignores them.
- **Keep package versions in dependency manifests**, not comments.
- **Document what signatures cannot carry:** invariants, error shapes, edge cases,
  units, or semantic nuances, rather than restating a type or function signature.
- **Keep comments concise.** Avoid motivational prose, fixture or implementation
  history, and narration inside function bodies as well as doc comments.
- **Follow dependency direction.** A consumer may mention the dependency it calls;
  a dependency should not name a downstream consumer.
- **Document a shared contract once**, on the declaration, letting its name carry
  the explanation at use sites. Duplicated explanations create drift.
- **Attach single-declaration comments to the declaration.** Use doc-comment
  syntax; reserve banners for sections containing several related declarations.
  In F#, put `///` above the declaration's attributes. In TypeScript, put
  `/** ... */` immediately above the declaration.
- **Synchronize comments with behaviour.** Update or remove comments when the
  behaviour changes.
- **Treat comments and specs as claims.** Verify assertions such as "single-pass"
  or "matches rule X" against the implementation before committing.

## Documentation ownership

- `package.json` and `scripts/Build.fsx` define the executable build contract.
- README is the current quick-start guide for setup and use.
- `CODING_STANDARDS.md` and its linked human guides own contributor-wide rules.
- `GLOSSARY.md` owns shared domain definitions; implementation details belong in
  the relevant design or operational documents.
- `docs/architecture.md` owns current architectural constraints. `docs/adr/`
  records consequential architectural and domain-model decisions and rationale,
  linking to detailed sources rather than replacing them.
- `docs/` contains detailed current operational guidance.
- `specs/` contains feature requirements and detailed design explanations;
  `specs/done/` retains completed design records.
- `AGENTS.md`, skills, agents, and path instructions own automated-contributor
  procedure and direct pointers to human standards, rather than copies of those
  rules or command manuals.
- PRs and Git history record migrations. Current-state documentation describes
  how the repository works now, not the sequence of commands or designs replaced.

When guidance serves more than one audience, keep the complete explanation in
its owning surface and link to it elsewhere.

## Handling review feedback

Separate the requested outcome from its stated rationale. If experimental
evidence contradicts a premise affecting correctness or safety, explain it and
resolve the decision with the requester before making that consequential change.
Once the tradeoff is understood and explicitly decided, follow the decision.
Apply underlying feedback to equivalent in-scope surfaces without expanding
unrelated scope; a local correction is not a blanket rule.
