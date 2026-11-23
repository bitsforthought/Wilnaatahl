# TypeScript testing standards

This guide describes how TypeScript tests are organized and written in
Wilnaatahl, building on [CODING_STANDARDS.md](../../CODING_STANDARDS.md),
[general TypeScript standards](typescript.md), and
[shared testing standards](testing.md). For how to run the TypeScript test
suites and coverage targets, see [Build and Validation](../build.md#commands).

## Test location and Vitest environment

Tests live under `tests/typescript/`, following the same directory structure as
`src/` so each module's tests are easy to locate.

Vitest defaults to the Node environment, which keeps pure logic tests fast.
Opt into `jsdom` with a top-of-file `// @vitest-environment jsdom` pragma only
for tests that genuinely exercise browser APIs or React DOM rendering.

## Assertions

### Choose matchers that match what you are proving

- `toBe` checks `Object.is` identity—use it for primitives and when verifying
  exact object reference identity.
- `toEqual` compares values recursively; `toStrictEqual` also enforces exact
  object shape and prototype equality. Prefer a single whole-value assertion
  when the whole object is the contract.
- Avoid `toStrictEqual` on third-party library objects whose internal private
  fields can differ despite identical public state. For example, compare a
  Three.js `Quaternion` via its public components:
  - ✅ Prefer: `expect(quaternion.toArray()).toEqual([0, 0, 0, 1]);`
  - ❌ Avoid: `expect(quaternion).toStrictEqual(new Quaternion());`

### Verify canonical defaults and reference independence

When testing a factory or default constructor, comparing two fresh calls only
proves they agree—both could be equally wrong. Compare against the explicit
expected value, and if callers may mutate the returned object, separately verify
that each call returns a distinct instance:

```ts
// ✅ Prefer: proves both the expected default value and independent allocation.
const first = createDefaultPosition();
const second = createDefaultPosition();
expect(first).toEqual({ x: 0, y: 0, z: 0 });
expect(first).not.toBe(second);

// ❌ Avoid: passes even if createDefaultPosition returns the wrong values or a shared object.
expect(createDefaultPosition()).toEqual(createDefaultPosition());
```

### Assert mathematical invariants directly

For vectors, colours, and 3D geometry, assert the geometric or mathematical
invariant itself rather than checking an indirect proxy:

```ts
// ✅ Prefer: directly verifies that the projected point lies near the expected target.
expect(actual.distanceTo(expected)).toBeLessThan(1e-6);

// ❌ Avoid: checking only one coordinate or an indirect intermediate value.
expect(actual.x).toBeCloseTo(expected.x);
```

## Testing reactive subscriptions

When testing React hooks or components subscribed to Koota traits (such as
`useTrait`), exercise the full subscription lifecycle—not only the initial
mounted state:

```ts
// ✅ Prefer: covers mount-before-add, live update while present, and removal.
const { result } = renderHook(() => useTrait(entity, Position));
expect(result.current).toBeUndefined();
act(() => entity.add(Position({ x: 1, y: 2, z: 0 })));
expect(result.current).toEqual({ x: 1, y: 2, z: 0 });
act(() => entity.set(Position, { x: 3, y: 4, z: 0 }));
expect(result.current).toEqual({ x: 3, y: 4, z: 0 });
act(() => entity.remove(Position));
expect(result.current).toBeUndefined();

// ❌ Avoid: mounting only after the trait already exists, which misses add/remove wiring.
entity.add(Position({ x: 1, y: 2, z: 0 }));
const { result: initialOnly } = renderHook(() => useTrait(entity, Position));
expect(initialOnly.current).toEqual({ x: 1, y: 2, z: 0 });
```
