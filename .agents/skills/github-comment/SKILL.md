---
name: github-comment
description: >-
  Use before posting any new GitHub issue or pull request comment (conversation,
  inline review, reply, or review body with text) to add the agent attribution
  prefix.
---

# Identify agent-posted GitHub comments

Prefix every new agent-posted GitHub comment—regardless of posting account or
whether the user supplied the exact wording—with `[<login>'s AI]` as its own
first paragraph.

Applies to new issue comments, pull request conversation comments, inline review
comments, replies, and non-empty review bodies. Leave issue descriptions, pull
request descriptions (handled by [`pr`](../pr/SKILL.md)), empty or
whitespace-only review bodies (inline comments attached to that review are still
prefixed), and drafts intended for the user to post themselves unprefixed.

## Steps

1. **Resolve the GitHub login:** Run `gh api user --jq '.login // empty'` and
   trim the result. If the command fails or returns an empty value, surface the
   error to the user and stop before posting.
2. **Prepend the prefix:** Place `[<login>'s AI]` on line 1, followed by a blank
   line, then the comment body unchanged so leading headings, lists, tables,
   blockquotes, and code blocks keep their formatting.

For example, when `gh api user --jq '.login // empty'` returns `bitsforthought`:

```markdown
[bitsforthought's AI]

## Review response

- Updated the retry check.
```
