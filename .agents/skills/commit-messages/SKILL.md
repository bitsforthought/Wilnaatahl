---
name: commit-messages
description: >-
  Write or revise commit messages using repository conventions, staged-diff
  inspection, safe Git sequencing, and required agent trailers. Use whenever
  creating, revising, or reviewing a commit message.
---

# Write or revise a commit message

Every commit message has a concise imperative subject followed by at least one
descriptive body paragraph explaining both **what changed** and **why**.

## Content and formatting

- Inspect the complete staged diff before drafting, and describe only what the
  commit actually contains—not planned follow-up work or unstaged edits.
- Write the subject in the imperative mood without a trailing period.
- After a blank line, explain the motivating behaviour, constraint, defect, or
  design decision in one or more paragraphs. Include non-obvious compatibility
  concerns, preserved behaviour, or deliberate trade-offs; leave routine
  implementation details to the diff.
- Avoid file lists, repeated identifiers visible in the diff, and exhaustive
  change logs. (`Add tests` is too vague; narrating every assertion is too
  detailed—state the behavioural guarantee the tests add and why it matters.)
- Wrap every line at a maximum of 80 columns.

For example:

```text
Improve import error messages

Normalize arbitrary rejected values so unexpected string conversions cannot hide
the original read failure. Preserve useful Error-like messages and JSON
diagnostics while retaining a safe fallback for unprintable values.
```

## Git sequencing and trailers

1. Before committing or revising an existing commit, follow
   [Published history](../../../AGENTS.md#published-history) for authorization,
   amend eligibility, and history protections.
2. When amending an eligible commit:
   - For a message-only revision, use `git commit --amend --only -F <file>` so
     unrelated staged work is preserved and never folded in unintentionally;
     inspect the index before and after amending.
   - Before omitting `--only` to include staged changes in an amend, inspect the
     staged diff to confirm only intended changes are staged.
3. When creating a new commit, use `git commit -F <file>` to preserve the
   subject, paragraphs, wrapping, and trailers exactly.
4. End with whatever agent trailers the active harness requires, separated from
   the body by a blank line. For example, Copilot CLI requires:

```text
Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>
Copilot-Session: <current-session-id>
```
