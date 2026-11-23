---
name: commit-messages
description: >-
  Write or revise Wilnaatahl commit messages using contributor conventions,
  staged-diff inspection, safe Git sequencing, and required agent trailers.
  Use whenever creating, revising, or reviewing a commit message.
---

# Write or revise a commit message

1. Read [commit-message conventions](../../../CONTRIBUTING.md#commit-messages)
   and [English standards](../../../CODING_STANDARDS.md#domain-terminology-and-english).
   Inspect the complete staged diff before drafting; compare the message with
   the actual commit contents.
2. Before revising history, determine whether the commit has been pushed.
   For a message-only revision of an unpushed commit, use
   `git commit --amend --only -F <file>` so unrelated staged changes are not folded
   into it. Inspect the index before and after amending. If the user intends to
   amend content too, verify the staged diff before omitting `--only`.
   For a pushed commit, follow
   [published-history safeguards](../../../CONTRIBUTING.md#published-history).
3. When committing is authorized, use `git commit -F <file>` to preserve the
   subject, paragraphs, wrapping, and trailers exactly; multiple `git commit -m`
   arguments are easy to leave unwrapped.
4. End with the repository-required agent trailers, separated from the body by
   a blank line:

```text
Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>
Copilot-Session: <current-session-id>
```
