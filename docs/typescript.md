# General TypeScript standards

These rules apply to **production and tests**, including TSX, alongside the
[shared coding standards](../CODING_STANDARDS.md). Production work additionally
follows [TypeScript production](typescript-production.md); tests additionally
follow [shared testing](testing.md) and [TypeScript testing](typescript-testing.md).

## Imports and types

- Put all `import` statements at the top of the file. Avoid inline imports such
  as `import("...").T`, keeping dependencies visible together.
- Prefer named public types over type-query indirection, including in tests.
  Import the contract's type: `EntityId` for an F# entity ID, `Entity` for a
  Koota entity object, `World` or `IWorld` for the relevant world. Avoid
  `typeof entity`, `ReturnType<typeof createWorld>`, `ReturnType<World["spawn"]>`,
  and `Parameters<typeof render>[0]` when the public type exists. Type queries
  and `ReturnType`/`Parameters` are appropriate only for shapes genuinely
  lacking a named public type.
- When importing generated Fable types or runtime modules, follow the
  [stable generated import surface](architecture.md#components-and-data-flow).

## Meaningful transformations and explanations

- Name representation conversions: replace unexplained repeated `slice(1)`
  transformations with a helper naming the returned representation.
- Apply [positional-value naming](../CODING_STANDARDS.md#name-values-by-their-role)
  at TypeScript call sites, including the two booleans to `updateWorldMatrix`.
- Define acronyms once at their first appearance in file reading order.
  Domain-standard acronyms are acceptable after expansion. A constant's comment
  above a function appears before the function's doc comment; localizing such a
  constant inside the function it serves can put the explanation first.
- When a function implements non-obvious maths, explain what it does and why it
  works in a sentence, linking an external reference. The arithmetic is visible
  in code; the concept is not. Apply the
  [shared comment contract](../CODING_STANDARDS.md#write-comments-that-stay-true).
