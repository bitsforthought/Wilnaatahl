# Current architecture

Wilnaatahl visualizes genealogical relationships of Gitxsan huwilp members using
a React/TypeScript frontend and an F# core compiled to JavaScript through Fable.
This guide owns the current constraints. Before changing language responsibilities
or state ownership, read [ADR 0001](adr/0001-fsharp-shared-logic-typescript-adapters.md)
and [ADR 0002](adr/0002-ecs-shared-state-ownership.md) for their rationale.
The [coding standards](../CODING_STANDARDS.md) apply across these boundaries.

## Components and data flow

- **Frontend:** React in `src/react-components/` and `src/main.tsx`.
- **Core:** F# domain model, view model, ECS traits, entities, and systems in
  `src/Wilnaatahl.Core/`, compiled to JavaScript via Fable.
- **Interop:** `src/generated/` is generated from F# for type-safe TypeScript
  interop. Regenerate with `npm run fake "--" --target FableCompileSrc`; never
  hand-edit it. Import the Fable runtime from `src/generated/fable-library/`,
  not `fable_modules/fable-library-ts.<version>/`. The bridge is regenerated for
  whichever runtime Fable emits, keeping imports stable across Fable upgrades.
- **State:** [Koota](https://github.com/pmndrs/koota) is the ECS library.
  `src/main.tsx` provides a `World` through `<WorldProvider>`. Components use
  `useWorld()`, `useQuery()`, `useTrait()`, and `useActions()` for state and actions.
- **ECS bridge:** `src/ecs/koota/kootaWrapper.ts` bridges Koota's TypeScript API
  and the F# ECS interfaces. F# layout, animation, dragging, movement, selection,
  and undo/redo systems run each frame through `useFrame()` in `TreeScene.tsx`.
- **Rendering:** `@react-three/fiber` and Three.js. Scene components include
  TreeScene, HuwilpGroup, TreeNodeMesh, ElbowSphereMesh, and LineMesh.
  `src/ecs/rendering.ts` synchronizes Koota trait changes to Three.js meshes.
- **Styles:** `src/style.css` contains global CSS with light/dark mode.

Production runs as **Fable-generated JavaScript in a browser**, not the CLR.
Reason about that runtime when describing behaviour or selecting dependencies.

## Language responsibilities

Prefer F# by default, not only for domain logic. Renderer-independent rules,
computations, and shared data structures belong in F#, consumed through Fable.
TypeScript is appropriate when direct dependence on DOM, Three.js, or other
browser-library types makes it an adapter. Do not proxy those APIs into Fable
solely to avoid TypeScript. Collect browser measurements in the adapter, call F#
for computations over plain values, and apply the result; a TypeScript caller
is not itself a reason to put the rules in TypeScript. React components use the
view model and ECS systems for state and actions.

### Presentation-only TSX

JSX files may contain hook, state, props, and style wiring, but not arithmetic,
string composition, branching, or I/O sequences encoding domain or layout logic.
Move domain/layout logic to F# and regenerate `src/generated/`; put
browser-specific logic in a tested `.ts` sibling. The TypeScript coverage
denominator intentionally excludes `.tsx`, so placing computation there evades
the gate.

### Localization and presentation formatting

Locale-dependent date and number formatting belongs in the TypeScript view layer
(for example `Intl.DateTimeFormat`), not F#. Translatable language strings come
from a shared locale catalog authored in F# and consumed on both sides through
Fable: one `Locale` type, no .NET `CultureInfo`. F# import messages and TypeScript
UI chrome localize the same way.

The F# view model stays presentation-neutral, for example a `DateOnly` plus any
raw-text fallback, leaving date formatting to TypeScript. Gitxsan data values
(a specific House's/clan's name, a person's Name) are never translated. Gitxsan
words used as UI labels, such as "Wilp" and "Pdeeḵ", are chrome that may be
localized in an all-English or all-Gitxsan UI, so belong in the shared catalog.

## State ownership

The ECS, acting as the application's database, is the only default home for shared
mutable application state. Apply the
[shared mutation constraint](../CODING_STANDARDS.md#mutable-state-and-design-necessity)
to working values and test state.

Language choice and ECS ownership are independent boundaries: either language
can implement an ECS system. DOM and Three.js references may live in
TypeScript-only traits on their entities, as `MeshRef` does; browser-library
types do not justify a parallel registry for shared state.

Rendering systems share the camera reference on a singleton entity and canvas
dimensions at World scope. The view synchronizes changed values before
`runSystems`. Keep temporary measurements and derived results local to the call,
not in extra traits or caches just to cross the language boundary.

### Derive rather than mirror state

Avoiding redundant state outranks "F# is authoritative". Both languages can query
the same Koota world. A one-line derivation of state both sides already see, such
as "the overlay shows" = View mode **and** exactly one node `Selected`, belongs
where consumed, not in an extra trait recomputed each frame. A cached copy is a
second source of truth that can disagree with its inputs; that cost is real,
whereas "the rule lives in F#" is only a default.

Keep derivations in F# when they are genuine domain logic, more than a trivial
predicate over traits, when several consumers would otherwise repeat them, or
when recomputing per consumer is measurably expensive. TypeScript derivations
need direct Vitest coverage.

### Write only changed trait values

Koota's `set` notifies change subscribers unconditionally; it does not diff old
against new. Writing a recomputed value every frame re-renders all subscribed
components at 60 fps. Guard writes on an actual change. Where several systems
write the same field, factor the guard into one helper, such as
`Systems.Controls.setButtonDisabled`. Adding or removing a tag is safe:
Koota's `add`/`remove` no-op when the trait is already in the desired state.

## ECS behaviour boundaries

### One behaviour per system

Decompose systems by what the app does, not by the kind of entity or data touched.
Removing one system should switch off exactly one behaviour and leave the others
working.

For example, "the mode determines which controls are available" belongs wholly
to `Systems/ViewMode.fs`, including hiding undo/redo and select-mode buttons.
Other systems own those buttons and declare them `MoveModeOnly` without reading
the mode themselves.

A system reading another system's state for chrome usually contains misplaced
behaviour. Reading it because the state changes what its own behaviour means,
such as View mode changing what clicking a node does, is correct. A system needing
to run at two points in a frame is a sign it holds two behaviours.

### Shared traits

Cross-cutting traits belong in `Traits/`, not the writing system. System modules
may declare private traits such as their button discriminators, or outward
signals consumed only by TypeScript, such as `FileCommands.OpenFileRequested`.
Once another F# system reads a trait, move it to `Traits/`. Otherwise every
reader must `open` the writer's module, implying a dependency on its behaviour
when the dependency is only on shared state. `ViewTraits.CurrentMode` is written
by `Systems.ViewMode` and read by `Selection` and the view layer.

### Frame ordering

Order systems in `Runner.fs` so derived values are recomputed after their inputs;
otherwise they lag a frame. Prefer removing an ordering constraint by handing
the behaviour to whoever owns the input, rather than splitting a system across
the pipeline.

Remaining constraints are real behaviour: state them in the `runSystems` comment
and pin them with tests driving whole frames through `runSystems`, not tests of
one isolated system. Currently `animate` precedes `dragNodes` so a grab during
animation captures the post-animation position; `dragNodes` precedes
`handleUndoRedo` so a completed drag commits the command undo/redo must see in
the same frame.

### Same-frame input

Derive intents once rather than resolving input through system order. Events
live for the whole frame, with `cleanupEvents` last, so several clicks can be
raised before any system runs. Each captures the `AppMode` live when raised.
Resolve its target's `EmitsIntent` (`Traits/Intents.fs`) from the declaration in
the pre-system Runner snapshot. A click on an entity without `EmitsIntent` means
nothing.

Runner derives the frame's ordered `Intent list` once, up front, and hands the
same immutable list to every system that reads it. Later declaration mutations
affect only later snapshots and frames. `updateViewMode` and `selectNodes` fold
the identical click-ordered sequence, so each click order produces the result
it implies regardless of which system Runner calls first.

A system rewriting `EmitsIntent` as it applies an intent, such as `ChangeMode`'s
button flipping to name the opposite mode, must not derive the list again
mid-frame: that would make the frame depend on a later declaration mutation.
`Dragging` still folds raw drag input directly in queue order according to its
own semantics; dragging never resolves to an intent.

The empty scene/background is a click target like any other, on a singleton
entity tagged `Background`. `handleDragStart` discards every queued click,
including background clicks, because a drag and a click cannot apply together.

## Test backends

Most domain, view-model, and app/ECS-system tests live in
`tests/Wilnaatahl.Core.Tests/`, running against the .NET mock.
`tests/Wilnaatahl.ECS.Tests/` proves reusable mock/wrapper equivalence on both .NET
and real Koota through Fable, not app behaviours. Its minimal conformance surface
is what lets Core.Tests exercise other F# logic with confidence.
Use [F# runtime selection](fsharp-testing.md#select-the-runtime) and
[portable ECS contracts](testing/portable-ecs.md) for the test rules;
[ADR 0004](adr/0004-portable-ecs-equivalence-tests.md) records the rationale.
