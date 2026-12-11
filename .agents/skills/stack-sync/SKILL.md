---
name: stack-sync
disable-model-invocation: true
description: Synchronize remaining layers of a partially merged stack without pruning.
---

# Synchronize a partially merged stack

The user selects this workflow. Do not classify PRs or switch to another
maintenance workflow. Load `gh-stack` for command semantics and non-interactive
requirements; pass `--remote origin` to synchronization and rebase commands.

## Confirm the target

1. Require a clean worktree with `git status --short --branch` and record the
   starting branch. Never stash, discard, reset, or move unrelated changes.
2. Select only the requested stack through an existing local branch. Keep an
   already active matching stack; otherwise run
   `git switch --no-guess <supplied-local-branch>` (read a supplied PR's head
   branch with `gh pr view <number-or-url> --json headRefName`). If no surviving
   selecting branch is identified, stop and ask. Do not use `gh stack checkout`,
   reconstruct missing branches, or remove a conflicting registration.
3. Run `gh stack view --json`. Confirm it identifies the requested chain and
   retain the trunk and branches in stack order, including PR identities and
   merge/queue states. Require merged lower layers and at least one unmerged
   layer (a queued PR is not merged). Stop if this contradicts the request.

## Synchronize

1. Confirm every remaining branch has an existing local ref with
   `git show-ref --verify refs/heads/<branch>`; missing refs block
   synchronization. Switch to the first unmerged branch with
   `git switch --no-guess <branch>` using recorded stack order, not PR numbers.
2. Run `gh stack sync --remote origin` without `--prune` so remaining branches
   and PR bases update together without manual per-branch rebasing.
3. On exit `3`, follow `gh-stack`'s
   [Rebase conflicts (exit 3)](../gh-stack/references/troubleshooting.md#rebase-conflicts-exit-3)
   and
   [After a squash merge](../gh-stack/references/troubleshooting.md#after-a-squash-merge)
   recovery with `--remote origin`, then rerun `gh stack sync --remote origin`.
4. Treat `Sync aborted` (see
   [Local and remote stacks have diverged](../gh-stack/references/troubleshooting.md#local-and-remote-stacks-have-diverged);
   note `sync` exits `0` when non-interactive), other errors, or ambiguous state
   as a stop. Do not force-push manually, discard metadata, or run cleanup
   instead.

## Verify

1. Confirm the worktree is clean, `gh stack view --json` shows the expected
   remaining chain with no `needsRebase`, and each remaining branch reports `0 0`
   from `git rev-list --left-right --count <branch>...origin/<branch>`.
2. Verify the first unmerged PR targets the trunk and each later PR targets its
   immediate remaining predecessor.

If the recorded starting branch was outside this stack and still exists, restore
it without rebasing or otherwise modifying it. Leave merged local branches and
the registration in place; this workflow does not prune or perform final
cleanup.
