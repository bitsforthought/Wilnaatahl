# General TypeScript standards

This guide describes the TypeScript conventions used across Wilnaatahl's
frontend source, TSX components, and tests, building on
[CODING_STANDARDS.md](../../CODING_STANDARDS.md). For browser, React, and
Three.js patterns, see [TypeScript production standards](typescript-production.md);
for tests, see [shared testing](testing.md) and
[TypeScript testing](typescript-testing.md).

## Imports and generated code

- **Put all `import` statements at the top of the file.** Keeping imports
  together makes a module's dependencies visible at a glance.
  - ✅ Prefer: `import type { Entity } from "koota";` at the top of the file.
  - ❌ Avoid: inline `param: import("koota").Entity` type imports inside
    signatures or function bodies.
- **Never hand-edit `src/generated/`.** Those files are compiled from F# by
  Fable; regenerate them with `npm run fake "--" --target FableCompileSrc`
  whenever F# signatures or logic change.
- **Import the Fable runtime through the generated bridge.** The build
  generates a stable re-export bridge at `src/generated/fable-library/` so
  TypeScript imports do not break when Fable upgrades its versioned output
  folder.
  - ✅ Prefer: `import { ... } from "../generated/fable-library/...";`
  - ❌ Avoid: `import { ... } from "../generated/fable_modules/fable-library-ts.4.x.x/...";`

## Types

- **Import named public types instead of deriving them with type queries.**
  This applies in tests as well as production code. Reserve `typeof`,
  `ReturnType`, and `Parameters` for shapes that genuinely have no exported
  name.
  - ✅ Prefer: `import type { Entity, World } from "koota";` and
    `import type { EntityId, IWorld } from "../generated/...";`
  - ❌ Avoid: `typeof entity`, `ReturnType<typeof createWorld>`,
    `ReturnType<World["spawn"]>`, or `Parameters<typeof render>[0]` when a
    named public type exists.

## Clarity and explanations

- **Name representation conversions.** When slicing, parsing, or reshaping a
  value to switch representations, extract a small helper whose name states what
  the returned value represents.
  - ✅ Prefer: `function stripLeadingHash(hexColour: string): string { return hexColour.slice(1); }`
  - ❌ Avoid: repeating unexplained `value.slice(1)` calls across multiple sites.
- **Name non-obvious boolean and positional arguments** (see
  [Name values by their role](../../CODING_STANDARDS.md#name-values-by-their-role)).
  - ✅ Prefer:
    ```ts
    const includeParents = true;
    const includeChildren = false;
    mesh.updateWorldMatrix(includeParents, includeChildren);
    ```
  - ❌ Avoid: `mesh.updateWorldMatrix(true, false);`
- **Expand acronyms on first use.** Spell out a non-obvious acronym the first
  time a reader encounters it in a file; after that, using the acronym is fine.
  If a top-level constant's comment uses an acronym that is explained in a
  function below it, either spell it out at the constant or move the constant
  inside the function where it is used.
- **Explain non-obvious math concisely.** When a function implements a
  non-obvious geometric or mathematical formula, add a one-sentence comment
  explaining _what_ the formula computes and _why_ it works (with a link to a
  reference if helpful), rather than narrating the arithmetic line by line (see
  [Comments](../../CODING_STANDARDS.md#comments)).
