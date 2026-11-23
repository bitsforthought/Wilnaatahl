---
applyTo: "**/*.fs,**/*.fsx,**/*.ts,**/*.tsx"
---

# Applicable coding standards

Before writing, changing, or reviewing matching files, read
[shared coding standards](../../CODING_STANDARDS.md) and the applicable guides:

- `.fs`/`.fsx`, including tests: [general F#](../../docs/fsharp.md).
- `.ts`/`.tsx`, including tests: [general TypeScript](../../docs/typescript.md).
- Production F#: [F# production](../../docs/fsharp-production.md).
- Production TypeScript/React/Three.js:
  [TypeScript production](../../docs/typescript-production.md).
- Any tests: additionally [shared testing](../../docs/testing.md) and
  [F# testing](../../docs/fsharp-testing.md) or
  [TypeScript testing](../../docs/typescript-testing.md).
  Load the F# testing guide's conditional references for portable ECS, test forms,
  or fixtures whenever those conditions apply.
- Application boundaries or ECS behaviour, including tests of their contracts:
  [current architecture](../../docs/architecture.md).

Test-only work loads general and testing guidance, not production-only detail.
