# TypeScript production standards

This guide adds conventions specific to Wilnaatahl's React, Three.js, and
browser-facing TypeScript code, building on
[general TypeScript standards](typescript.md). It is intended for contributors
working on the frontend application; you do not need it when writing tests
alone. For how TypeScript interacts with the F# core and Koota ECS world, see
[Architecture](../architecture.md).

## Hot-path callbacks

[Koota](https://github.com/pmndrs/koota) query callbacks such as `updateEach`
run every animation frame for every matching entity. Pass a named function
instead of an inline arrow function so the closure is allocated once rather than
on every frame:

```ts
// ✅ Prefer: function allocated once and reused every frame.
function syncMeshPosition(entity: Entity): void {
  /* update mesh from entity traits */
}
world.query(Position, MeshRef).updateEach(syncMeshPosition);

// ❌ Avoid: allocates a new closure on every frame.
world.query(Position, MeshRef).updateEach((entity) => {
  /* update mesh from entity traits */
});
```

## Constrain required traits at the Koota query boundary

When a system requires specific traits on every entity it visits, constrain
those traits in the Koota query and project them with `select` rather than
reading them back through optional `entity.get(...)` calls and guarding against
`undefined` downstream (see
[Trace producer, guarantee, and consumer boundaries](correctness-and-tests.md#trace-producer-guarantee-and-consumer-boundaries)).

```ts
// ✅ Prefer: required traits are guaranteed by the query and projected with non-optional types.
function syncNodeMesh([person, mesh]: [Person, Mesh]): void {
  /* update mesh using guaranteed person and mesh values */
}

world.query(PersonRef, MeshRef, Not(Hidden)).select(PersonRef, MeshRef).readEach(syncNodeMesh);

// ❌ Avoid: omitting a required trait from the query and guarding optional reads downstream.
function syncNodeMeshWithGuard(entity: Entity): void {
  const person = entity.get(PersonRef);
  const mesh = entity.get(MeshRef);
  if (!person || !mesh) return;
  /* update mesh */
}

world.query(PersonRef, Not(Hidden)).forEach(syncNodeMeshWithGuard);
```

## React and Three.js lifecycle

- **Keep per-frame visual state out of React `useState`.** Updating React state
  inside `useFrame` triggers a full React re-render every frame and resets to
  the initial state on remount (causing a one-frame flash). Mutate Three.js
  objects and DOM nodes directly through refs instead—for example,
  `TreeNodeMesh.tsx` attaches Three.js meshes and label DOM elements via
  `useMeshRef` and `useLabelRef` (`src/ecs/customHooks.ts`) so the rendering
  system updates transforms directly each frame without re-rendering React.
- **Observe Koota tag traits reactively.** Koota's `useTrait(entity, TagTrait)`
  returns a truthy empty object (`{}`) when the tag is present and `undefined`
  when it is absent, and re-renders when the tag is added or removed. Checking
  `useTrait(entity, TagTrait) !== undefined` keeps React components subscribed
  to tag changes cleanly.
- **Keep structural reasoning separate from unmeasured performance claims.**
  React in Wilnaatahl is deliberately thin; per-frame work happens primarily in
  F# ECS systems and Three.js. When proposing a React or TypeScript refactor,
  justify it by the bug it prevents or the lifecycle clarity it gains rather
  than speculating about garbage-collection pressure or GPU churn without
  measurements.
