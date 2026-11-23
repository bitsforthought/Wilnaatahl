# TypeScript testing standards

Use these rules alongside [shared testing](testing.md),
[general TypeScript](typescript.md), and [shared coding standards](../CODING_STANDARDS.md).
They apply to authors and reviewers; production-only references are not needed
for test-only work.

TypeScript tests live under `tests/typescript/` and use Vitest. Mirror the source
layout. Use the default Node environment for pure logic, opting into jsdom with
`// @vitest-environment jsdom` only for browser or React DOM behaviour.

## Assertions

- **Choose matchers by contract.** `toBe` uses `Object.is`: use it for primitives
  and required reference identity. `toEqual` recursively compares values;
  `toStrictEqual` additionally pins strict shape and prototype semantics.
  Prefer one whole-value assertion when the whole value is the contract. Do not
  use `toStrictEqual` on library objects whose private runtime fields differ
  despite equivalent public state; for a Three.js quaternion compare its
  documented `[x, y, z, w]` array.
- Follow [independent guarantees](testing.md#observable-contracts). Keep both value
  equality and `not.toBe` when the contract requires equal but independently
  allocated defaults.
- **Assert canonical defaults, not just agreement between instances.** Two fresh
  values can be equally wrong. Compare the factory result with its named
  canonical constructor or explicit expected value; separately assert reference
  independence where mutability makes that significant.
- **Assert mathematical invariants directly.** For vectors, colours, or geometry,
  test the invariant itself, such as near-zero vector distance for alignment,
  not an unstated mathematical premise.

## Reactive code

Exercise subscription boundaries: first add-after-mount, updates while the trait
is present, and removal. Mounting only before or only after the trait exists can
miss a broken subscription path.

## Commands

Use [build and validation](build.md) for invocation and focused targets:

- `npm run fake "--" --target TestTypeScript` runs the full TypeScript suite,
  including Koota conformance.
- `npm run fake "--" --target TestKoota` runs only portable Koota conformance.
- `npm run fake "--" --target TestTypeScriptWithCoverage` generates TypeScript
  coverage.
