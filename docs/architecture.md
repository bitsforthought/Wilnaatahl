# Architecture

This document explains how Wilnaatahl is structured and why its major technical
choices were made. It is written for contributors and reviewers who want to
understand how the F# core, TypeScript frontend, and Entity Component System
(ECS) fit together. Architectural Decision Records under `docs/adr/` capture the
deeper trade-offs behind individual decisions—in particular
[ADR 0001](adr/0001-fsharp-shared-logic-typescript-adapters.md) and
[ADR 0002](adr/0002-ecs-shared-state-ownership.md).

## System overview and build pipeline

Wilnaatahl visualizes genealogical relationships of Gitxsan huwilp members as an
interactive 3D scene in the browser. The application is split into two languages
joined by code generation:

1. **F# core (`src/Wilnaatahl.Core/`, `src/Wilnaatahl.ECS/`):** holds the
   genealogical domain model, layout math, view model, localization catalog, and
   most interactive ECS systems.
2. **TypeScript frontend (`src/react-components/`, `src/ecs/`, `src/main.tsx`):**
   renders the UI with React and the 3D scene with `@react-three/fiber` and
   Three.js, and connects Koota to the F# ECS interfaces.

To run in the browser, [Fable](https://fable.io/) compiles the F# core to
TypeScript under `src/generated/`. **Vite** (`vite.config.ts`) then transpiles
and bundles all TypeScript and TSX—both handwritten frontend code and Fable's
generated TypeScript—into browser JavaScript (`dist/` for production builds, or
in memory during `npm run dev`). Because Vite handles the TypeScript-to-JavaScript
step, no `.js` files are generated under `src/generated/`.

Although production runs as JavaScript in a browser, most F# unit tests run on
the **.NET CLR** (`tests/Wilnaatahl.Core.Tests/`). Running on the CLR gives fast
execution and access to mature .NET testing libraries (xUnit, FsCheck, Unquote)
while testing the exact same F# logic. To ensure the .NET ECS test mock stays
faithful to the browser runtime, a small cross-backend conformance suite
(`tests/Wilnaatahl.ECS.Tests/`) executes the same ECS contracts against both the
.NET mock and real Koota compiled through Fable (see
[ADR 0004](adr/0004-portable-ecs-equivalence-tests.md)).

## Language responsibilities

Wilnaatahl prefers **F# by default** for renderer-independent logic, domain
rules, layout calculations, and shared data structures. Algebraic data types,
immutability, and exhaustive pattern matching make genealogical graphs,
validation, and state transitions easier to model accurately and refactor safely.

**TypeScript** handles code that directly touches browser APIs, the DOM, React,
or Three.js—collecting measurements from the browser, feeding plain values into
F#, and applying computed results back to the scene. Rather than building
artificial wrappers to proxy browser APIs into Fable, browser-specific logic
stays directly in TypeScript.

### Presentation-only TSX

TSX components focus purely on hook, state, props, and style wiring. Domain
logic and layout calculations belong in F#, and browser-specific helper logic
belongs in tested `.ts` modules rather than inline inside `.tsx` files. Keeping
`.tsx` presentation-only makes React components easy to reason about and matches
the repository's code coverage configuration, which intentionally excludes `.tsx`
files from the TypeScript tests' code coverage denominator.

## Shared state with Koota ECS

Wilnaatahl uses [Koota](https://github.com/pmndrs/koota) as its Entity Component
System (ECS) framework. Interactive 3D graph visualization updates node positions,
animations, drag gestures, selection state, and projected labels every frame,
with both F# systems and TypeScript/Three.js rendering reading and writing the
same scene state. Modelling that shared state as a flat world of entities and
traits (Koota's term for components) decouples behaviours from UI component
hierarchies and gives both languages a single source of truth.

`src/main.tsx` provides the shared `World` through `<WorldProvider>`, and
`src/ecs/koota/kootaWrapper.ts` bridges Koota's TypeScript API to the F# ECS
interfaces. Language choice and ECS ownership are independent: either language
can read or write ECS traits, and Three.js/DOM object references (such as
`MeshRef`) live directly on their entities as TypeScript-only traits rather than
in a parallel lookup table. Rendering systems share the camera reference on a
singleton entity and canvas dimensions at World scope, synchronized by the view
before each frame's systems run.

### Systems and traits

Systems are organized around **one behaviour each** (such as mode switching,
selection, dragging, animation, or undo/redo) rather than around entity types,
so disabling one system turns off one behaviour cleanly without breaking others.
For example, `Systems/ViewMode.fs` owns which controls appear in each mode;
other systems simply tag their buttons `MoveModeOnly` instead of reading the
mode themselves.

Traits read by more than one F# system live in `src/Wilnaatahl.Core/Traits/` so
readers depend only on shared state rather than importing another system's
behaviour module. System-private traits (like button discriminators) or outward
signals read only by TypeScript (like `FileCommands.OpenFileRequested`) can stay
in the module that writes them.

### Derived state and Koota's `set` behaviour

Both F# and TypeScript can query the same Koota world. Avoiding redundant state
outranks keeping every tiny predicate in F#: a trivial derivation over state
both sides already see (such as showing the detail overlay when in View mode
with exactly one `Selected` node) belongs where it is consumed rather than in an
extra cached trait that can fall out of sync. Keep derivations in F# when they
represent genuine domain logic, are reused by several consumers, or would be
costly to recompute repeatedly.

An important Koota detail to keep in mind is that **`set` notifies subscribers
unconditionally** without comparing old and new values. Writing a recomputed
value every frame causes subscribed React components to re-render at 60 fps.
Guard trait writes on an actual change (factoring shared guards into helpers
such as `Systems.Controls.setButtonDisabled`). Tag traits are already safe:
Koota's `add` and `remove` are no-ops when the tag is already in the desired
state.

### Frame ordering and same-frame input

Each animation frame, `TreeScene.tsx` invokes the F# system pipeline (`Runner.fs`)
through `useFrame()`. Systems are ordered so derived values run after their
inputs—for instance, `animate` runs before `dragNodes` so grabbing a moving node
captures its post-animation position, and `dragNodes` runs before
`handleUndoRedo` so a completed drag commits its command in the same frame. Any
remaining ordering constraints are documented in `runSystems` and verified with
whole-frame tests.

Click input is decoupled from system execution order (see
[ADR 0005](adr/0005-shared-frame-intent-snapshot.md)). Queued click events live
for the whole frame (cleaned up last) and capture the live `AppMode` when
raised. Before running input-handling systems, `Runner.fs` resolves all queued
clicks once against the pre-system `EmitsIntent` declarations into a single
immutable `Intent list` shared by every consumer. That way, mutating an entity's
`EmitsIntent` mid-frame (such as flipping a mode button) cannot change how
remaining clicks in the same frame are interpreted. Drag events are handled
directly in queue order by `Dragging`, and starting a drag discards queued
clicks—including clicks on the singleton `Background` entity—because a drag and
a click cannot apply together.

## Localization and presentation formatting

Translatable UI text and F# import messages share one F# locale catalog
(`Locale` type, with no `.NET CultureInfo`) compiled through Fable for both
sides. Locale-sensitive date and number formatting stays in the TypeScript view
layer via standard browser APIs such as `Intl.DateTimeFormat`, keeping the F#
view model presentation-neutral (for example carrying a `DateOnly` plus any
raw-text fallback).

Gitxsan data values—such as a specific House name, clan name, or a person's
Name—are never translated. Gitxsanimx terms used as UI labels (such as "Wilp" or
"Pdeeḵ") are UI chrome and belong in the shared catalog so the interface can be
localized cleanly in the future. For now, all displayed text is under the English
locale, even Gitxsanimx terms.

## Repository layout

- `src/Wilnaatahl.Core/`: F# domain model (`Model.fs`), view model and layout
  (`ViewModel/`), and ECS traits, entities, and systems (`Traits/`, `Entities/`,
  `Systems/`, `Runner.fs`).
- `src/Wilnaatahl.ECS/`: reusable F# ECS interfaces, Koota bindings, and the
  .NET test mock.
- `src/generated/`: Fable-generated TypeScript output and the stable runtime
  bridge (`src/generated/fable-library/`).
- `src/ecs/`: TypeScript ECS wrapper (`koota/kootaWrapper.ts`), browser-side
  traits, Three.js rendering synchronization (`rendering.ts`), and custom hooks.
- `src/react-components/` and `src/main.tsx`: React presentation components and
  application entry point.
- `src/style.css`: global stylesheet including light and dark themes.
- `tests/Wilnaatahl.Core.Tests/`: .NET unit and whole-frame ECS system tests.
- `tests/Wilnaatahl.ECS.Tests/`: cross-backend ECS conformance tests run on both
  .NET and Koota.
- `tests/typescript/`: Vitest tests for TypeScript adapters, hooks, and UI logic.
