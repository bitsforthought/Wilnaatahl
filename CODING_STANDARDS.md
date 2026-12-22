# Coding standards

This guide introduces Wilnaatahl's coding standards for both human contributors
and automated reviewers. It covers the conventions shared across the whole
codebase and points to detailed guides for specific languages, testing, and
review focus areas. For how to propose changes, run validation, and submit pull
requests, see [CONTRIBUTING.md](CONTRIBUTING.md).

## Finding the right guide

The shared principles below apply everywhere. General language conventions apply
to both production code and tests; production-only guides add details specific
to the browser application and are not needed when working only on tests.

| Area                                   | Guide                                                                                                                                                   |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F# (production, tests, and scripts)    | [General F#](docs/standards/fsharp.md)                                                                                                                  |
| Production F#                          | [F# production](docs/standards/fsharp-production.md)                                                                                                    |
| TypeScript and TSX (production & test) | [General TypeScript](docs/standards/typescript.md)                                                                                                      |
| Production TypeScript                  | [TypeScript production](docs/standards/typescript-production.md)                                                                                        |
| Testing                                | [Shared testing](docs/standards/testing.md), [F# testing](docs/standards/fsharp-testing.md), [TypeScript testing](docs/standards/typescript-testing.md) |
| Application structure and ECS design   | [Architecture](docs/architecture.md) (see `docs/adr/` for decision rationale)                                                                           |
| Build, CI, and code-generation scripts | [Infrastructure standards](docs/standards/infrastructure.md)                                                                                            |

## Focus areas for review

During Standards review, apply a focus area only when the change introduces a
**concrete, plausible risk** in that area—not merely because a file matches a
broad category. If a focus area's applicability is borderline, leave it out and
record why.

| Focus area            | When it applies                                                                                                    | Guide                                                            |
| --------------------- | ------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------- |
| Correctness and tests | Executable behaviour, configuration, or tests with concrete risk of missing behavioural guarantees or regressions. | [Correctness and tests](docs/standards/correctness-and-tests.md) |
| Security              | Trust boundaries, untrusted input, sensitive information, permissions, dependencies, or destructive operations.    | [Security](docs/standards/security.md)                           |
| Performance           | **Production code only:** hot paths, layout, ECS per-frame updates, or rendering with a structurally visible cost. | [Performance](docs/standards/performance.md)                     |
| Accessibility         | Interactive controls, keyboard/focus behaviour, visual cues, or information conveyed to users.                     | [Accessibility](docs/standards/accessibility.md)                 |
| Documentation         | **Markdown (`.md`) files only:** guides, architecture docs, standards, specs, or agent instructions.               | [Documentation](docs/standards/documentation.md)                 |

## Domain terminology and English

Before naming domain concepts, consult [GLOSSARY.md](GLOSSARY.md) for canonical
terms, definitions, and Gitxsan plurals.

Sim Algyax (Gitxsanimx) is **not** a Canadian language—the Gitxsan nation
precedes Canada by more than 10,000 years—so please avoid framing the language
or people as Canadian. Avoid the word **"band"** in code, comments, and specs,
as its legal meaning under Canada's _Indian Act_ does not apply here and invites
confusion; prefer **"group"** or a more specific domain term.

Authored English text uses Canadian spelling: `prioritize` (not `prioritise`),
`colour` and `behaviour` (not `color` and `behavior`), and `math` (not `maths`).
Existing identifiers, API names, quoted text, and Sim Algyax/Gitxsanimx text are
exempt.

Prefer precise, culturally neutral technical terms such as "browser APIs", "DOM
references", or "Three.js rendering" instead of "native". Identifiers like
`nativeOnly` in Fable are the exception, since changing them is outside the
scope of this project.

## Formatting and line endings

The repository uses LF line endings and space indentation, configured in
`.editorconfig` and `.gitattributes`. Layout is handled automatically by
Fantomas (for `.fs`/`.fsx`) and Prettier (for `.ts`/`.tsx`, Markdown, and JSON).
Running `npm run format` applies both formatters without refactoring your code
(see [Build and Validation](docs/build.md#commands) for other targets).

## Name values by their role

When a literal or positional argument's meaning is not obvious at the call site,
give it a descriptive name rather than leaving bare numbers or booleans inline.
Bind named values at the narrowest useful scope—local to the call site when used
once, or shared in one module when reused—and choose names that reflect their
role and unit. Two values that happen to share the same number (for example,
`0.5` used both as a scale factor and as an offset) should have separate bindings
that name each role.

Focus on values whose meaning would otherwise be hidden (see the examples below),
rather than introducing pointless indirection around self-evident literals such
as `0` for an empty count or `1` for an increment. Where a constant's specific
value matters, a brief comment explaining why that value was chosen is helpful.

**TypeScript**

```ts
// ✅ Prefer: each positional input names its role.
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

// ❌ Avoid: the constructor gives no clue what each number means.
const camera = new PerspectiveCamera(55, 1, 0.1, 100);
```

**F#**

```fsharp
// ✅ Prefer: the name and expression explain both the role and exact value.
let frameDeltaSeconds = 1.0 / 60.0
runSystems world frameDeltaSeconds

// ❌ Avoid: the unit and role of this value are hidden.
runSystems world (1.0 / 60.0)
```

## Mutable state and simplicity

Keep mutable working values local to a call or owned by a specific object
instance rather than storing them in module-level variables or shared caches.
For example, prefer an instance field on a controller or a local variable inside
a function over a file-scoped `let mutable scratch = ...` that breaks reentrancy
and hides data flow—even in single-threaded code.

```fsharp
// ✅ Prefer: working state is local to the call.
let computeLayout nodes =
    let workspace = Dictionary<NodeId, Point>()
    ...

// ❌ Avoid: module-level mutable scratch state hides data flow and breaks reentrancy.
let private scratchWorkspace = Dictionary<NodeId, Point>()
```

Shared application state lives in the ECS world (see
[Architecture](docs/architecture.md#shared-state-with-koota-ecs)); avoid moving
temporary scratch values into ECS traits simply to work around this guideline.
Shared mutable state in tests is appropriate only when required by the test
framework or browser harness, with explicit isolation and cleanup.

## Comments

Prefer clear names and structure over explanatory comments. When a comment is
needed, explain the non-obvious constraint, invariant, or external contract
rather than narrating what the code already says, and update or remove comments
whenever behaviour changes.

### Explain non-obvious math

When code implements a non-obvious geometric or mathematical formula, explain
the method rather than narrating the arithmetic line by line. Cover the details
a reader cannot infer from the symbols alone—such as the coordinate spaces,
units, invariants or domain assumptions, and why the method works (with a
reference link when helpful). Write as much as needed for clarity, and preserve
useful existing mathematical explanations rather than truncating them to fit an
arbitrary sentence count.
