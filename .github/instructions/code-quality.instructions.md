---
applyTo: "**/*.fs,**/*.fsx,**/*.ts,**/*.tsx"
---

# Agent code-quality guardrails

Follow [CODING_STANDARDS.md](../../CODING_STANDARDS.md) and its linked guides
for language and testing standards. Apply these additional editing guardrails
when writing or modifying F# or TypeScript code.

## Keep code moves mechanical

When relocating existing code, preserve its named functions, helper boundaries,
declaration order, and useful explanatory comments, including doc comments
directly attached to moved declarations. A move should be easy to review as the
same code in a new home.

Do not combine relocation with inlining, restructuring, renaming, reordering,
or comment deletion unless the task explicitly requires that separate refactor
or the original text is no longer correct. Compare the old and new forms before
declaring the move complete; checking only that behaviour still passes can miss
deliberately preserved structure and explanation.

## Remove dead supporting code

Remove unused overloads, unreachable branches, and orphaned helpers. Removal
must be deep: when deleting a function, also delete the data structures,
derivation logic, and helper types that exist solely to serve it. Search every
reference before declaring the removal done. If removal causes a compile error,
fix the root cause rather than retaining dead code as a workaround.

Before hardening a new abstraction or failure-handling subsystem, ask whether
ownership, isolation, existing tooling, or deletion removes the problem. Use the
smallest sufficient resolution.

## Write comments that stay true

Comments create dependencies the compiler cannot check. A comment that names a
caller, test, or unrelated type can silently rot when that other code changes;
describe the local contract so the comment stays true for as long as the
declaration does.

Every comment creates review work: a human must fact-check it against the code.
Default to no comment. Spend that attention on constraints, rejected alternatives,
non-obvious consequences, or external contracts the code cannot express clearly.
Usually one or two sentences suffice.

Before writing a comment, ask:

1. **Does the code already say this?** If it narrates the next few lines, improve
   names or structure instead.
2. **Does this belong here?** Document a shared contract once on its declaration
   and architectural principles in [docs/architecture.md](../../docs/architecture.md),
   not at each call site.
3. **Would one sentence do?** Length is not thoroughness; every sentence adds a
   claim a reviewer must verify.

- **Describe the contract, not the caller.**
  - ✅ Prefer: `Member1 and Member2 are source person ids; no ordering invariant is imposed.`
  - ❌ Avoid: `Member1 and Member2 are reordered later by Couple.create.`
  - An illustrative example naming a caller is still a caller reference. State
    the property abstractly.
- **Keep test knowledge out of production comments.**
  - ✅ Prefer: `The message prefix is the cross-backend contract.`
  - ❌ Avoid: `TrackingTests M14 asserts StartsWith on this message.`
- **State unrepresented fields directly.** If a data structure intentionally
  omits fields from its input format, say which fields are omitted rather than
  justifying the omission by naming whichever caller currently ignores them.
- **Keep package versions in dependency manifests**, not comments.
- **Document what signatures cannot carry:** invariants, error shapes, edge cases,
  units, or semantic nuances, rather than restating a type or function signature.
- **Keep comments concise.** Avoid motivational prose, migration history, and
  narration inside function bodies as well as doc comments.
- **Follow dependency direction.** A caller may mention the dependency it calls;
  a dependency should not name its callers.
- **Document a shared contract once**, on the declaration, letting its name carry
  the explanation at use sites.
- **Attach single-declaration comments to the declaration.** Use doc-comment
  syntax; reserve banners for sections containing several related declarations.
  In F#, put `///` above the declaration's attributes. In TypeScript, put
  `/** ... */` immediately above the declaration.
- **Synchronize comments with behaviour.** Update or remove comments when
  behaviour changes, and verify claims such as "single-pass" or "matches rule X"
  against the actual implementation before committing.
