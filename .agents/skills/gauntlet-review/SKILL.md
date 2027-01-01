---
name: gauntlet-review
description: >-
  Review committed changes for project completion, or review a branch or PR
  since a fixed point, across Spec and Standards axes with diverse models
  when the harness supports multiple model providers.
---

# Gauntlet review

You are the coordinator. Every commit to be pushed must pass `gauntlet-review`
before push, regardless of why it was created—whether an initial PR commit
(one stack layer, a standalone task, or a complete integration branch) or a
follow-up commit on an already-published branch (such as human PR feedback).
A delegated task's completion is not automatically a separate review boundary.
Never bypass a required `gauntlet-review` because a diff is small or touches
only one file; a one-file required review still dispatches the
[leaf-reviewer brief](references/leaf-reviewer.md), assigned axis brief, and
review packet on the applicable route.

For a follow-up commit on an already-published branch, review that commit's
delta and the surrounding context needed to judge it against the originating
acceptance criteria (including effects on earlier accepted behaviour), rather
than re-auditing unchanged PR history. When multiple commits are to be pushed,
each requires review; reviewing only the tip does not cover unreviewed
ancestors.

This skill is the repository's completion review. Explicit user requests for
`code-review` still use that skill directly, though its single-model output
does not replace completion review when multiple model providers are available.
For implementation workflows, the
[implementation lifecycle](../../../docs/agents/implementation.md) covers
validation, commits, and safe publication.

As coordinator, you own pre-review validation checks, candidate commit
preparation (during implementation), review packet assembly and axis isolation,
reviewer dispatch, adjudication, fix-round coordination, and publication gating.
Leaf reviewers perform read-only inspection only, governed by the
[leaf-reviewer brief](references/leaf-reviewer.md). Review-only requests are
strictly read-only: report adjudicated findings without editing files,
committing, amending, or publishing.

## 1. Pin the inputs and discover the Spec

Use the fixed point the user supplied (commit, branch, tag, or merge-base), or
the lifecycle's recorded review base, and pin the target candidate's full 40-
or 64-character commit SHA (the specified candidate commit, or resolved from
`HEAD`—for example via `git rev-parse HEAD`—when reviewing the current branch
tip), plus the parent tip for a stacked layer. If no fixed point is available,
ask for it.

Route the mechanical clean-status (including untracked files), `HEAD`-pin, ref,
and non-empty three-dot diff-scope checks through Step 2's
`scripts/PrepareGauntletReview.fsx` command rather than running duplicate
manual Git prechecks. If the worktree is dirty, `HEAD` does not match the
pinned candidate commit SHA, or any packet precondition fails, **fail fast and
stop** so the dirty state or checkout mismatch is resolved explicitly—do not
work around it with temporary worktrees or fallback inspection paths. Keep the
checkout clean and unchanged for the entire review round so parallel reviewers
read a consistent candidate tree.

Record the fixed-point SHA, actual merge-base, and candidate SHA (plus the
parent tip for a stacked layer) from the prepared packet's `packet.json`.
Review committed changes only, including every in-scope new file.

Follow [`code-review`](../code-review/SKILL.md) for Spec discovery (commit issue
references, user-supplied path, or matching file under `docs/`, `specs/`, or
`.scratch/`). If none is found, ask where the Spec is; if the user confirms none
exists, record **no spec available** and skip the `Spec` axis. Do not require
Plan mode or invent a chat-requirements contract. An inaccessible referenced
Spec is missing evidence, not `no spec available`, and a skipped `Spec` axis is
not evidence of Spec compliance.

## 2. Select models and prepare the packet

### Model policy

#### Multi-provider harness

In a multi-provider harness (such as GitHub Copilot CLI), dispatch one reviewer
per provider using the pinned models and settings below on every applicable axis
(`Standards`, and `Spec` when not skipped) and every fix round:

| Provider  | Model               | Reasoning effort | Context tier |
| --------- | ------------------- | ---------------- | ------------ |
| Anthropic | `claude-sonnet-5.6` | `high`           | `default`    |
| OpenAI    | `gpt-6.1-terra`     | `high`           | `default`    |
| Google    | `gemini-4-hydrogen` | `high`           | `default`    |

Each pinned entry is that provider's initial effective model; a pre-emptive user
preference does not replace it, and only an explicitly approved same-provider
fallback changes it while the choice remains in session context. Pass each
provider's effective model ID, `high` reasoning effort, and `default` context
tier explicitly on every dispatch rather than using `auto`, inheriting
coordinator settings, or selecting alternate models on your own. Start the
default panel without asking the user to select models.

**Same-provider fallback:** prompt the user only when an effective model is
unavailable, its dispatch fails, or its review is incomplete for
reviewer-specific reasons (including a harness report that it could not honour
`high` reasoning effort or `default` context tier). Do not trigger model
substitution for missing shared inputs (report the actual blocker instead) or
for substantive findings (route those through Step 4 adjudication).

When prompting for fallback:

1. Report the affected provider, model ID, and failure reason, and preserve
   every completed review from the round.
2. Build the choice list from the current session's model roster for that
   provider, showing exact model IDs without prices. Exclude models known to be
   unavailable or incompatible with `high` reasoning effort and `default`
   context tier.
3. For a plausibly transient failure, include an explicit option to retry the
   same model. Never retry or substitute automatically; require an explicit
   selection even when only one eligible replacement exists.
4. Dispatch an approved replacement with `high` reasoning effort and `default`
   context tier, and apply it to outstanding and future dispatches for that
   provider—including remaining axes, subsequent fix rounds, and later
   `gauntlet-review` invocations in the same session while the choice remains in
   session context. If the replacement fails or the harness reports a settings
   downgrade, reopen this fallback prompt rather than substituting automatically
   or counting the review complete.
5. If no usable same-provider option exists or the user declines, record the
   affected axis as **incomplete** and keep the publication gate blocked.

Do not persist replacement choices across sessions or add a preference or
recovery mechanism; start from the pinned table in a new session or when a prior
choice is no longer in session context.

#### Single-provider harness

In a single-provider harness (such as Claude Code or OpenAI Codex), complete the
packet, standards-selection, validation-check, and axis-isolation setup below,
then skip the multi-provider fan-out and invoke unmodified
[`code-review`](../code-review/SKILL.md) directly. Supply the axis-specific
inputs (preserving pull request feedback isolation), review packet, assigned
axis brief, and [leaf-reviewer brief](references/leaf-reviewer.md), and direct
`code-review` to forward them into each leaf reviewer sub-agent it dispatches;
then proceed to Step 4 for adjudication and fix rounds.

### Candidate packet and validation check

Generate the pinned Git packet for the initial round and every fix round in a
fresh, caller-supplied directory outside the repository using
[scripts/PrepareGauntletReview.fsx](../../../scripts/PrepareGauntletReview.fsx)
(never reuse a prior round's output directory):

```text
dotnet fsi --warnaserror --warnon:3886 scripts/PrepareGauntletReview.fsx -- --fixed-point <ref> --candidate-sha <sha> --output-dir <external-dir> [--previous-reviewed-sha <sha>] [--stack-parent-sha <sha>]
```

`--candidate-sha` must be a full 40- or 64-character hexadecimal commit SHA.
Optionally pass `--stack-parent-sha <sha>` for a stacked layer and
`--previous-reviewed-sha <sha>` on fix rounds. The script validates clean
working-tree status (including untracked files), the `HEAD` pin matching
`<candidate-sha>`, resolvable refs, a non-empty three-dot scope, and an output
path outside the repository; if it exits non-zero, **fail fast and stop**
rather than assembling Git artifacts manually or working around the failure.

On success, the script writes `packet.json`, `status.txt`, `commits.json`,
`review.diff`, and `changed-files.json`, plus `resolution.diff` when
`--previous-reviewed-sha` is supplied. Packet preparation performs no
repository-file or Git-metadata writes and writes artifacts only under the
supplied external directory. Before dispatching reviewers, verify that every
expected artifact for the round exists in `<external-dir>` and is readable; if
any is missing or unreadable, stop and treat the packet as incomplete.

Keep Spec discovery, standards selection, validation interpretation, reviewer
dispatch, and adjudication with the coordinator—the script produces only the
pinned Git artifacts. Keep coordinator-owned review artifacts (discovered Spec
copies, validation results/logs, prior-round adjudication notes, and the
session ledger) in session storage outside the repository unless requested,
alongside the external generated packet directory, and supply them by path
(plus claimed fixes on fix rounds). Do not copy base or candidate file trees
into session storage; the clean pinned checkout already holds the candidate
tree and Git preserves base blobs by commit identity.

**Isolate pull request feedback by axis.** On follow-up commits addressing human
pull request feedback, save the pull request feedback / review-comment artifact
for `Spec` reviewers and coordinator adjudication only. Omit pull request
feedback from `Standards` packets and prompts so `Standards` remains an
independent audit against repository standards.

Pass file paths and a concise scope rather than pasted transcripts.

**Select minimum applicable guides from the actual diff.** Consult
[CODING_STANDARDS.md](../../../CODING_STANDARDS.md) to determine which language
and focus-area guides apply to the changed files, and pass their exact paths in
the `Standards` dispatch packet. Always include
`docs/standards/documentation.md` whenever `.md` files appear in the diff.
Reviewers may still identify and apply additional guides when the diff warrants
them.

Verify that supplied validation evidence matches the pinned candidate (including
formatting and generated output), not an older `HEAD`. Follow
[`validate-change`](../validate-change/SKILL.md#scope-and-reuse) when deciding
whether earlier validation runs are still valid: for Fable code changes, `.NET`
tests alone miss invalid emitted TypeScript, and TypeScript tests alone do not
exercise the `.NET` implementation. Request additional validation runs only when
the existing checks leave a specific risk uncovered. Treat missing or unreadable
validation evidence as **incomplete**, not clean.

## 3. Dispatch flat parallel reviewers

Read [`code-review`](../code-review/SKILL.md) to pick up its Standards
discovery rules, Fowler smell baseline, and `Standards` / `Spec` briefs.

In a multi-provider harness, launch up to **6 fresh leaf sub-agents in parallel**
in one turn—3 for `Standards` (Anthropic, OpenAI, Google) and 3 for `Spec`
(Anthropic, OpenAI, Google; omitted when **no spec available**)—passing each
provider's effective model ID, `high` reasoning effort, and `default` context
tier from Step 2. Never reuse a session across axes or rounds.

Supply each reviewer with:

- Its single assigned axis (`Standards` or `Spec`), pinned
  fixed-point/merge-base/candidate SHAs, packet paths, and the
  coordinator-selected standards paths (for `Standards`) or Spec and follow-up
  pull request feedback paths (for `Spec` only, per Step 2).
- The assigned axis brief from [`code-review`](../code-review/SKILL.md) and the
  [leaf-reviewer brief](references/leaf-reviewer.md).

Keep current-round reports private to you until every assigned reviewer
completes. Do not adjudicate or edit the candidate before all reviewers return,
and never count a failed, incomplete, or settings-downgraded session as clean;
resolve reviewer-specific failures through Step 2's same-provider fallback while
preserving completed reviews.

## 4. Adjudicate on evidence

Maintain a session-local ledger recording each reviewer/model, axis, status,
focus-area applicability decisions, findings, consolidated duplicates,
accepted/rejected/deferred decisions with evidence, and resolving changes.

Adjudicate against requirements, applicable standards, and evidence—never by
majority vote. Agreement is not proof, and a lone reviewer may find the real
defect:

- **Defects** (concrete failures) and **Standards violations** (citing a
  documented rule) must be resolved before completion.
- **Unverified concerns** block completion only if acceptance-critical; otherwise
  record their disposition.
- **Optional improvements** are non-blocking; do not promote preferences or
  hypothetical risks into requirements.
- **Clean-report coverage evidence:** check every clean `Standards` report
  against the triggered-check evidence rules in the
  [leaf-reviewer brief](references/leaf-reviewer.md), and handle any shortfall
  as an **incomplete** review under Step 3 (or re-dispatch on the
  single-provider route) before counting the round complete.

On follow-up commits addressing human pull request feedback, retain that
feedback during adjudication so you can reconcile intentional human-requested
standards exceptions with independent `Standards` findings and record the
rationale in the ledger.

If experimental evidence contradicts a requested rationale in a way that affects
correctness or safety, explain the evidence and resolve the decision with the
user before making that change.

## 5. Run fix rounds and finish

For implementation work, return accepted fixes to the responsible edit owner;
the lifecycle requires matching validation and squashing unpublished work into
a revised commit to be pushed before the next review round. For review-only
requests, skip fix rounds and go directly to the final record and summary below.

For each follow-up round:

1. Re-verify the clean pinned-checkout precondition for the new candidate SHA,
   and prepare a fresh external packet directory via Step 2's
   `scripts/PrepareGauntletReview.fsx` command with
   `--previous-reviewed-sha <sha>` (and `--stack-parent-sha <sha>` when
   stacked). Verify every expected artifact—including `resolution.diff`—exists
   and is readable, then add the claimed fixes, updated validation evidence,
   and adjudicated previous-round findings per Step 2's packet and
   axis-isolation rules. Arrange any required test or validation execution
   yourself and supply the results in the packet; leaf reviewers remain
   read-only.
2. Launch fresh parallel sessions for every axis with unresolved findings or
   changed scope: use Step 2's effective provider models, `high` reasoning
   effort, `default` context tier, and same-provider fallback rules in
   multi-provider harnesses, or invoke unmodified
   [`code-review`](../code-review/SKILL.md) in single-provider harnesses.
3. Dispatch the axis-specific fix-round inputs (preserving pull request feedback
   isolation), fix-round packet, assigned axis brief, and
   [leaf-reviewer brief](references/leaf-reviewer.md) on the applicable route so
   each reviewer applies the brief's fix-round scope; on the single-provider
   route, direct `code-review` to forward them into each leaf reviewer sub-agent
   it dispatches.

Allow **at most five rounds total**:

- Stop early when a complete round finishes with no genuine findings or
  acceptance-critical uncertainties remaining and all deferrals resolved.
- Escalate unresolved findings after round five, repeated disagreement, or lack
  of progress; never start round six or declare unfinished work complete.

Record the accepted base and reviewed commit SHAs, axis and focus-area
decisions, session results, ledger and validation paths, and round count.
Review approval applies to that exact commit SHA; modifying, squashing, or
replacing the commit after review (even with an identical Git tree) creates a
new commit identity that requires a new review before push.

Report a concise consolidated summary to the user: completion or blocked status,
axis and skipped/incomplete states, genuine findings, and key decisions. Keep
clean reports short and never dump raw reviewer transcripts verbatim.
