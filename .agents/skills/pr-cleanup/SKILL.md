---
name: pr-cleanup
disable-model-invocation: true
description: Clean up a standalone merged PR or a fully merged stack locally.
---

# Clean up merged PRs or stacks

The user selects this workflow and specifies whether the target is a
**standalone merged PR** or a **fully merged stack**. Never auto-classify PRs
versus stacks, discover stack membership for a standalone request, or switch to
another maintenance workflow. If the mode is unspecified or the target's state
contradicts the request, stop and ask.

## Confirm the target

1. Require a clean worktree with `git status --short --branch`. Never stash,
   discard, reset, or move unrelated changes to make cleanup proceed.
2. Follow only the path the user requested:

### Standalone merged PR

1. Run
   `gh pr view <number-or-url> --json number,url,state,headRefName,headRefOid,baseRefName`.
   Confirm the PR is `MERGED` and retain its URL, head branch, and `headRefOid`.
2. Read the trunk from `gh repo view --json defaultBranchRef` and confirm the
   PR's base is that trunk. Stop if its head branch is the trunk.
3. Limit the cleanup set to that PR's local head branch only. Leave unrelated
   local branches and stack registrations untouched; if the local branch is
   already absent, do not recreate it.

### Fully merged stack

1. Load `gh-stack` for command semantics and non-interactive requirements.
2. Select only the requested stack through an existing local branch. Keep an
   already active matching stack; otherwise run
   `git switch --no-guess <supplied-local-branch>` (read a supplied PR's head
   branch with `gh pr view <number-or-url> --json headRefName`). If no surviving
   selecting branch is identified, or registration identity is ambiguous, stop
   and ask. Do not use `gh stack checkout` or reconstruct missing branches.
   Record the selecting branch for unregistering later.
3. Run `gh stack view --json` and retain the exact branch list, trunk, and PR
   identities. Confirm every recorded PR is `MERGED` with `gh pr view` and
   retain each PR's `headRefOid`. Missing, open, or queued PRs block cleanup.
   Never infer merge state or stack numbers from PR numbers.
4. Keep the cleanup set fixed to this verified stack. Stop and ask if the trunk
   is in the deletion set, or if selecting or removing its registration would
   affect another stack. Leave unrelated branches and registrations untouched;
   missing local branches stay absent.

## Protect local commits

Before deleting anything, verify every existing local branch in the cleanup set
against its own confirmed merged PR:

1. Stop if the branch is checked out in another worktree.
2. Record the local branch tip and compare it with the confirmed PR
   `headRefOid`. Equality proves the tip is represented by the merged PR.
3. Otherwise fetch `refs/pull/<number>/head` from `origin`, verify
   `git rev-parse FETCH_HEAD` equals the confirmed `headRefOid`, and run
   `git merge-base --is-ancestor <local-tip> <confirmed-headRefOid>`.

Exit `0` proves ancestry; `1` means the branch contains unrepresented work; any
other exit means the check failed. A failed fetch, changed PR head, or
unsuccessful proof blocks deletion: preserve the branch and ask the user. Do not
substitute a newer fetched SHA for the recorded PR head.

## Clean up

1. Complete every local-commit proof above before deleting anything.
2. Run `git fetch --prune origin`, switch to the recorded trunk, and run
   `git merge --ff-only origin/<trunk>`. Stop on divergence; never reset,
   rebase, or force-update the trunk. Keep any stack registration intact until
   this succeeds.
3. **Stack path only:** return with
   `git switch --no-guess <recorded-selecting-branch>`, remove only the verified
   active registration with `gh stack unstack --local` (works for GitHub-backed
   and local-only registrations without touching GitHub or needing a stack
   number), and switch back to the updated trunk. Stop if any command fails.
   Never use bare `gh stack unstack`, and do not run `gh stack sync` just to
   delete already-merged branches.
4. Delete only existing branches in the verified cleanup set with
   `git branch -D <branch>`. Squash/rebase merges rewrite commit identities, so
   `-d` is not a reliable test once the ancestry proof has passed.

The request authorizes this local cleanup; do not ask again whether to remove
verified local branches or the verified local stack registration.

## Verify

1. Run `git fetch --prune origin` if needed to prune stale local remote-tracking
   refs. `fetch --prune` removes stale local remote-tracking refs, not remote
   branches; never delete a remote branch as routine cleanup.
2. Confirm the worktree is clean on the recorded trunk,
   `git rev-list --left-right --count <trunk>...origin/<trunk>` prints `0 0`,
   and every local branch in the cleanup set is absent.
3. **Stack path only:** confirm the exact local stack registration is absent and
   the recorded PRs remain `MERGED`.

Finish on the updated trunk even if cleanup began on an unrelated branch.
