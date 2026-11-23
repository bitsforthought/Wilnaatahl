# TypeScript, React, and Three.js production standards

This reference applies to the frontend and browser-library adapters in addition
to [general TypeScript](typescript.md). Test-only work does not need to load it.
Read [current architecture](architecture.md) for F#-generated view-model
consumption, presentation-only TSX, generated files and runtime imports, state
derivation, changed-value writes, and localization. Those boundaries prevent
duplicating domain logic in the thin TypeScript layer.

## Hot-path callbacks

ECS/query callbacks such as Koota `updateEach`, called per frame per entity,
reference named functions rather than inline lambdas so the closure is allocated
once.

## React and Three.js lifecycle

- **Keep per-frame visual state out of React `useState`.** Combining a `useState`
  value with `useFrame(setValue)` re-renders every frame and resets on remount,
  causing a one-frame flash of the default. Mutate the DOM/Three.js object
  directly through `useRef`, or use a mechanism doing so internally, such as
  drei `<Html distanceFactor>` for camera-distance label scaling.
- **drei `<DragControls>` is one-instance-per-draggable-subtree.** Per-node
  instances mis-attribute drag transforms: labels move but meshes do not. For
  per-node drag behaviour, use `@use-gesture/react`'s raw `useDrag`, which
  `<DragControls>` wraps.
- **Use reactive tag membership.** `useTrait(entity, TagTrait)` returns truthy
  `{}` when present and `undefined` when absent, re-rendering on add/remove.
  Use `useTrait(entity, TagTrait) !== undefined` to observe membership reactively.
- **Distinguish architecture from performance fixes.** Claims about "GPU resource
  churn" or "GC pressure" require measurements. React is deliberately thin;
  per-frame work happens in F# systems and Three.js, so React structural choices
  rarely dominate that cost. Justify structural refactors through preventing
  future bugs or simplifying lifecycle reasoning, not speculative performance.

The [component map](architecture.md#components-and-data-flow) identifies styling,
the Koota wrapper, and the rendering system rather than duplicating that map here.
