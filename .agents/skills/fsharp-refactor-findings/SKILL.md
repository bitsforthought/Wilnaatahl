---
name: fsharp-refactor-findings
description: >-
  Resolve fsharp-refactor findings and strict-gate failures while preserving
  behaviour and configured scope. Use for automatic fixes, blocking manual
  advisories, held out-of-scope suggestions, or review feedback on refactor rules.
---

# Address refactoring findings

## Scope and finding classes

Use [Build and Validation](../../../docs/build.md). Effective rules come from `fsharprefactor.json`
(per-rule options and analysis categories) and `.config/fsharp-refactor-performance.json`; a rule
disabled in the main file still runs when selected by the performance pass's `--codes`.

- **Automatic fix:** local runs apply edits and still fail on findings; inspect edits and rerun
  until clean. CI runs are report-only.
- **Blocking in-scope `note:` advisory:** has no automatic fix and fails the strict gate.
- **Non-blocking `held back by scope` summary:** outside configured scope; neither zero edits nor
  a clean exit guarantees zero held suggestions.

## Evaluate before changing code

- Inspect producer, consumers, actual collection types, and runtime. For production code, reason
  about Fable-generated browser code rather than CLR assumptions.
- Preserve evaluation order, laziness, allocation, public contracts, exception messages, and
  independent assertions. Keep existing traversal semantics instead of eager materialization, and
  cite measurements for any performance claim.
- Review automatic rewrites against [general F# standards](../../../docs/standards/fsharp.md),
  including semantic naming.
- **Refactor precedence:** when style feedback contradicts an enabled automatic `fsharp-refactor`
  rewrite, retain the tool's form while applying compatible improvements (such as better semantic
  names). Escalate concrete correctness-regression evidence to the user.

## Approval gates

Obtain explicit user approval before crossing any of these four boundaries:

1. **Held-back findings:** report non-blocking output and leave code unchanged until the user
   approves a specific suggestion after seeing its public/API implications; apply approved fixes
   manually under existing policy (repeated console output is not authorization).
2. **Scope widening or rule disables:** obtain explicit policy approval before changing `publicApi`,
   `apiChanges`, `--api-changes`, or forcing/disabling rules. Apply approved decisions across every
   owning configuration (including `.config/fsharp-refactor-performance.json`), reverse associated
   edits while keeping edits the user explicitly retained, and record the rationale in the PR.
3. **Unsafe or disputed in-scope advisories:** present concrete evidence for a user decision rather
   than suppressing findings, adding a findings baseline, or weakening tests.
4. **Coverage baseline reductions:** explain any coverage shift after a refactoring or reversion
   and obtain approval before lowering a ratchet.

## Verify completely

A strict failure can stop analysis before later inputs, so fixing the first finding does not prove
later inputs are clean. Rerun until all remaining inputs pass and unrelated policy is unchanged.
