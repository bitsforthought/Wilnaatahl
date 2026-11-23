# Standards reviewer

Review only whether the assigned change follows applicable **documented
contributor rules**. Use the [shared reviewer guide](shared.md) for the read-only
assignment, pinned scope, inspection, and report contract; do not coordinate
reviews or assess other axes.

## Load the applicable owners

Start at [CODING_STANDARDS.md](../../../../CODING_STANDARDS.md) and its routing
table. Read each applicable general language guide for production **and** tests.
For tests, additionally load shared testing and the language testing guide,
including conditional F# references for portable ECS, theories/properties/
repeated facts, and fixtures. Load lengthy production-only references only for
production work. For boundary/system changes, use
[current architecture](../../../../docs/architecture.md); ADRs supply rationale,
not a competing current-state rulebook.

For build/CI/codegen/package changes, apply the linked infrastructure guidance.
Use the actual executable configuration for formatting and refactor scope,
not guesses from conventions.

## Determine violations

For every standards violation, cite the owner document and specific section,
explain why the rule applies to this change, and identify the violating source
and consequence. Compare relocations with their base declarations and comments;
behavioural equivalence alone does not establish mechanical-preservation
compliance.

Check F# expressions throughout their data flow, including nested calls and
operator operands, rather than skimming top-level calls for pipe compliance.
Trace erased types to genuine heterogeneity and verify runtime-sensitive claims
against the applicable compiler/Fable/Koota evidence.

Apply [F# refactor precedence](../../../../docs/fsharp.md#refactor-precedence):
style feedback cannot demand undoing an enabled automatic rewrite. Compatible
semantic improvements remain applicable; concrete correctness-regression
evidence is a concern to resolve, not permission to alter scope or disable policy.

Treat undocumented heuristics, equally clear alternative formulations, and
personal preferences as non-blocking suggestions, not standards violations.
Do not manufacture requirements from reviewer agreement, inferred invariants,
or a request merely to describe a rule. Quote owner feedback accurately.
Formatting is owned by Prettier/Fantomas; omit formatting trivia.
