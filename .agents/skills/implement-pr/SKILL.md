---
name: implement-pr
description: >-
  Deliver small work as a single-commit pull request, from topic-branch
  preparation through validation, gauntlet review, and PR creation. Use for a
  spec, ticket, approved plan, or session task that fits one PR.
---

# Implement a single PR

Input: a spec, ticket, approved plan, or session context (no mandatory ticket
creation or plan mode). Output: one ready-for-review, single-commit pull
request targeting the delivery base.

You are the coordinator. Read the
[implementation lifecycle](../../../docs/agents/implementation.md) before
starting; it owns coordinator/implementer handoffs, test seams, validation,
commit preparation, and committed review.

## 1. Prepare branch and scope

Identify the acceptance criteria, approved test seams (obtaining any missing
design or seam decision before edits), and delivery base (the specified base,
or `main` when none is specified).

Inspect `git status --short --branch` and branch history:

- **New topic branch:** require a clean worktree (stop if unrelated edits
  prevent switching safely), fetch `origin`, fast-forward the local delivery
  base (stop on divergence or ambiguity), and create and check out a
  descriptive topic branch from that base.
- **Existing topic branch for this work:** confirm it targets the intended
  delivery base, reconcile prior progress against Git and GitHub, and stop if
  the branch belongs to other work or unrelated local commits sit in the review
  range.

Record the branch name, delivery base, and **tip to preserve** (the last-pushed
commit if already published, or the starting base commit for a new branch), and
update recorded validation and review evidence as work progresses.

## 2. Implement via vendor implement

Read and follow [vendor `implement`](../implement/SKILL.md) directly as the
implementation loop (it sets `disable-model-invocation: true`, so read the file
rather than invoking it via the Skill tool), with
[Adapting Matt Pocock's implementation skills](../../../docs/agents/implementation.md#adapting-matt-pococks-implementation-skills)
authoritative wherever vendor `implement` differs (review tool, commit timing,
and continuing through publication).

Follow [Assign the work](../../../docs/agents/implementation.md#assign-the-work)
for specialist delegation (`fsharp-implementer`, `typescript-implementer`, or
direct execution in this checkout) and **candidate** / **blocked** handoffs with
focused evidence paths.

## 3. Validate, finalize commit, and review

Apply
[Validate, prepare, and review](../../../docs/agents/implementation.md#validate-prepare-and-review)
and
[Prepare the commit to be pushed](../../../docs/agents/implementation.md#prepare-the-commit-to-be-pushed)
to the complete change—focused implementation checks alone do not satisfy
completion:

- **Commit and review base:** keep unrelated local edits untouched, finalize
  unpublished work into one commit before review (preserving
  [Published history](../../../AGENTS.md#published-history)), and run
  `gauntlet-review` on that exact commit SHA against the recorded delivery base.
- **Blocked gate:** stop and report **blocked**—surfacing failing checks,
  unresolved findings, and evidence paths—if validation fails or review findings
  remain unresolved. Publish only after both gates pass on the exact commit SHA.

## 4. Publish the PR and finish

Verify the preconditions in
[Prepare the commit to be pushed](../../../docs/agents/implementation.md#prepare-the-commit-to-be-pushed)
(no pending in-scope changes, unchanged remote tip, `HEAD` parent equal to the
recorded tip to preserve, and passing validation plus `gauntlet-review` evidence
matching the exact `HEAD` SHA), then push that exact reviewed commit unchanged
(`git push -u origin <branch>`) without rewriting it after review.

Write the PR body using [`pr`](../pr/SKILL.md), then create a non-draft PR
against the delivery base
(`gh pr create --base <delivery-base> --title ... --body-file ...`), or reuse
and update an existing open PR for this branch (`gh pr edit --body-file ...`)
when completing an interrupted publication. Verify `origin/<branch>` tracking,
local/remote tip agreement, PR base, OPEN state, non-draft status, and head SHA
matching the reviewed commit; stop and report **blocked** on any mismatch or
partial publication failure.

Record the branch, delivery base, reviewed publication SHA, validation and
review evidence paths, and PR URL, then report completion and stop. Human
approval, merging, and responding to human PR comments are outside this
workflow; address PR feedback only when explicitly requested.

## Recovery and published history

- **Resuming interrupted work:** reconcile actual Git and GitHub state (branch,
  base, remote tip, PR state, and recorded completion evidence) before acting.
  Finish only missing steps, and require verified evidence matching the exact
  commit SHA rather than treating a local commit or status note as review or
  publication.
- **Published history:** once a commit is pushed,
  [Published history](../../../AGENTS.md#published-history) governs all repairs
  and follow-up changes. Add reviewed follow-up commits rather than amending or
  rewriting published history; the single-commit initial-PR rule applies only to
  unpublished commits before initial publication.
