---
name: validate-change
description: >-
  Validate a Wilnaatahl change against its acceptance criteria and the
  build/test/coverage gate. Use for focused checks, final validation, or
  deciding whether existing validation evidence can be reused.
---

# Validation gate (build, test, coverage, lint)

Input: acceptance criteria and the candidate being checked. Output: candidate identity, command,
mode, result, and log path for each check. For uncommitted changes, identify the working content
as well as the base commit; `HEAD` alone is not the candidate.

## Commands and policies

Use [Build and Validation](../../../docs/build.md) for the focused-target catalogue, full-gate step
breakdown, and argument-forwarding syntax:

- Run `npm run validate` for local policy and `npm run validate "--" --ci` for non-writing CI
  policy. Run both only when the change affects their differences or acceptance criteria require
  both.
- Focused targets iterate quickly but do not replace `npm run validate`: .NET tests alone miss
  invalid Fable-emitted TypeScript, and TypeScript tests alone do not exercise .NET code.
- Warnings fail the build; fix them rather than suppressing exit status.

## Scope and reuse

- Verify acceptance criteria with focused tests and direct inspection before running the full gate;
  a green build alone does not establish the requested behaviour.
- Run the full gate on the stable completion candidate, and repeat whenever executable code, tests,
  dependencies, build configuration, or tool-consumed instructions change, or a failure/unresolved
  concern invalidates earlier evidence.
- Documentation-only changes need no build/test gate unless documentation checks exist.
  Prose/comment-only review fixes retain prior passing evidence and need only applicable formatting,
  link, or documentation checks. Tool-consumed directives and configuration are not prose.
- Reuse evidence for unchanged candidate content across handoffs, recording candidate identity
  before and after generation or formatting. A commit can preserve checked content, while changed
  or newly combined content needs applicable checks.
- Capture performance baselines before edits, defer repeated comparisons until correctness fixes
  settle, and repeat measurements only to meet stated criteria or resolve uncertainty.

This skill establishes validation evidence, not review approval or permission to publish.
