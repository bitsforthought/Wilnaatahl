---
name: pr-comment
description: >-
  Identify agent-posted pull request comments before posting or editing. Use
  whenever posting a new PR conversation comment, inline review comment, reply,
  or review body with text, or editing an existing PR comment.
---

# Identify agent-posted pull request comments

Apply this skill before posting any new pull request comment or editing an
existing pull request comment, regardless of which GitHub account performs the
post and even when the user supplied the exact comment text.

## Scope

- **New pull request comments (prefix when a Git username is available):**
  conversation comments, inline review comments, replies to existing comments or
  threads, and submitted review bodies containing text.
- **Edits to existing pull request comments (preserve existing attribution):**
  keep an existing prefix intact if present, and keep an unprefixed comment
  unprefixed.
- **Out of scope (leave unprefixed):** standalone drafts intended for the user
  to post themselves, pull request descriptions (handled separately by
  [`pr`](../pr/SKILL.md)), empty or whitespace-only review bodies (even when the
  review carries inline comments, which are each prefixed individually), and
  comments on issues (not pull requests).

## Steps

### 1. Classify the action

- **New pull request comment:** continue to Step 2. New replies are new comments
  and receive the prefix when a Git username is available.
- **Edit to an existing pull request comment:** inspect the existing comment body
  before editing:
  - If its first paragraph is a `[<name>'s AI]` attribution prefix, preserve
    that existing prefix as the first paragraph without removing, replacing, or
    duplicating it.
  - If it has no prefix, keep it unprefixed—do not infer authorship or add a
    prefix.
  - Leave other existing comments untouched; never edit a comment solely to add
    a prefix.
  - Skip Steps 2 and 3 and apply the edit.
- **Out-of-scope content:** leave the text unprefixed and stop applying this
  skill.

### 2. Resolve the effective Git username

Run `git config --get user.name` in the current repository context so
repository-specific and inherited Git configuration apply. Use only the output
of `git config --get user.name`; do not substitute the GitHub login or
`GIT_AUTHOR_NAME` / `GIT_COMMITTER_NAME` environment overrides, and do not
modify the user's Git configuration.

Handle the lookup result by exit code and output:

- **Exit code `0` with non-empty trimmed output:** use the trimmed value as
  `<git user.name>` in Step 3.
- **Exit code `1` with no error output (key unset), or exit code `0` with empty
  or whitespace-only output:** notify the user in the session that the comment
  will be posted without a prefix and suggest configuring a Git username (for
  example, `git config user.name "<Your Name>"`). Proceed immediately without
  waiting for approval, post the comment unprefixed, and keep the configuration
  notice out of the public comment.
- **Any other non-zero exit code, or any configuration or command error on
  `stderr`** (for example, malformed or unreadable Git configuration): surface
  the lookup error to the user and stop before posting, rather than treating the
  failure as a missing username.

### 3. Format the new comment

Place `[<git user.name>'s AI]` as its own first paragraph, followed by a blank
line, then the comment body unchanged. Keep the prefix separate from prose and
leading Markdown—never inline—so headings, lists, tables, blockquotes, and
fenced code blocks retain their formatting.

For example, when `git config --get user.name` returns `Bruce Johnston`:

```markdown
[Bruce Johnston's AI]

## Review response

- Updated the retry check.
```

## Completion check

Before posting or editing, confirm the applicable condition holds:

- **New comment with username:** line 1 is `[<git user.name>'s AI]`, line 2 is
  blank, and the comment body follows intact with its original Markdown
  structure (including when the user supplied the exact wording).
- **New comment with missing or empty username:** the session notice suggests
  configuring `user.name`, and the public comment contains neither a prefix nor
  the notice.
- **Existing comment edit:** an existing prefix is preserved once, or an
  unprefixed comment remains unprefixed.
- **Lookup error:** any configuration error other than an unset key was surfaced
  to the user and nothing was posted.
