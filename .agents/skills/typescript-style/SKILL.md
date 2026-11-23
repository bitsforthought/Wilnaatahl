---
name: typescript-style
description: >-
  Apply TypeScript coding standards when writing, modifying, or reviewing `.ts`
  or `.tsx` files, including tests and React/Three.js frontend code.
---

# Apply TypeScript standards

Start by reading [CODING_STANDARDS.md](../../../CODING_STANDARDS.md) and
[general TypeScript standards](../../../docs/standards/typescript.md), then load
the guide matching the area you are changing:

- **Frontend application code (`src/`):** read
  [TypeScript production standards](../../../docs/standards/typescript-production.md).
  Keep domain and layout logic in F# and browser, DOM, React, or Three.js code
  in TypeScript. If a frontend change requires new or modified F# logic, report
  that back to the coordinator rather than duplicating the logic in TypeScript.
- **TypeScript tests (`tests/typescript/`):** apply `typescript-testing`.

Run the relevant focused checks and return changed files, evidence paths, and
any unresolved questions to the coordinator. This skill does not run completion
review.
