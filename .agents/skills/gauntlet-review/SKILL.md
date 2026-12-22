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

For a follow-up commit on an already-published branch, review that commit's
delta and the surrounding context needed to judge it against the originating
acceptance criteria (including effects on earlier accepted behaviour), rather
than re-auditing unchanged PR history. When multiple commits are to be pushed,
each requires review; reviewing only the tip does not cover unreviewed
ancestors.

This skill is the repository's completion review. Explicit user requests for
`code-review` still use that skill directly, though its single-model output
does not replace completion review when multiple model providers are available.
For implementation workflows, the [implementation lifecycle](../../../docs/agents/implementation.md)
covers validation, commits, and safe publication. Review-only requests do not
authorize edits, commits, or publication.

## 1. Pin the inputs and discover the Spec

Use the fixed point the user supplied (commit, branch, tag, or merge-base), or
the lifecycle's recorded review base, and pin the target candidate commit SHA
(the specified candidate commit, or `HEAD` when reviewing the current branch
tip). If no fixed point is available, ask for it. Confirm the fixed point
resolves, the diff is non-empty, the worktree is clean, and `HEAD` matches the
pinned candidate commit SHA before dispatching any round:

```text
git rev-parse <fixed-point>
git rev-parse HEAD
git status --porcelain --untracked-files=all
git diff <fixed-point>...HEAD
git log <fixed-point>..HEAD --oneline
```

If `git status --porcelain --untracked-files=all` is non-empty or `HEAD` does
not match the pinned candidate commit SHA, **fail fast and stop** so the dirty
state or checkout mismatch is resolved explicitly—do not work around it with
temporary worktrees or fallback inspection paths. Keep the checkout clean and
unchanged for the entire review round so parallel reviewers read a consistent
candidate tree.

Record the fixed-point SHA, actual merge-base, and candidate SHA (plus the
parent tip for a stacked layer). Review committed changes only, including every
in-scope new file.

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
packet and axis-isolation setup below, then skip the multi-provider fan-out and
invoke [`code-review`](../code-review/SKILL.md) directly (applying the same
axis-specific inputs and reviewer rules) before proceeding to Step 4 for
adjudication and fix rounds.

### Candidate packet and validation check

Keep review artifacts in session storage outside the repository unless requested.
Save the pinned commit SHAs (fixed-point, merge-base, candidate), a
machine-generated diff (and resolution diff on fix rounds), status, commit list,
source manifest, discovered Spec, supplied validation results/log paths, and
prior-round adjudication notes. Do not copy base or candidate file trees into
session storage; the clean pinned checkout already holds the candidate tree and
Git preserves base blobs by commit identity.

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
the existing checks leave a specific risk uncovered. Unreadable material or
unfinished inspection is **incomplete**, not clean.

## 3. Dispatch flat parallel reviewers

Read [`code-review`](../code-review/SKILL.md) to pick up its Standards
discovery rules, Fowler smell baseline, and `Standards` / `Spec` briefs.

In a multi-provider harness, launch up to **6 fresh leaf sub-agents in parallel**
in one turn—3 for `Standards` (Anthropic, OpenAI, Google) and 3 for `Spec`
(Anthropic, OpenAI, Google; omitted when **no spec available**)—passing each
provider's effective model ID, `high` reasoning effort, and `default` context
tier from Step 2. Never reuse a session across axes or rounds, and never let
reviewers launch nested panels.

Supply each reviewer with:

- Its single assigned axis (`Standards` or `Spec`), pinned
  fixed-point/merge-base/candidate SHAs, packet paths, and the
  coordinator-selected standards paths (for `Standards`) or Spec and follow-up
  pull request feedback paths (for `Spec` only, per Step 2).
- The axis brief from `code-review/SKILL.md` and the
  [Reviewer instructions](#reviewer-instructions) below.

Keep current-round reports private to you until every assigned reviewer
completes. Do not adjudicate or edit the candidate before all reviewers return,
and never count a failed, incomplete, or settings-downgraded session as clean;
resolve reviewer-specific failures through Step 2's same-provider fallback while
preserving completed reviews.

### Reviewer instructions

Include these rules in every reviewer sub-agent prompt (they are addressed
directly to the reviewer):

- **Read-only with repository access:** inspect the pinned review packet, and
  read any file in the clean pinned repository checkout directly (or inspect
  pinned base revisions via read-only Git commands using the pinned `merge-base`
  SHA—or the previous reviewed SHA on a fix round—when full base-file context
  beyond the diff is needed) to verify surrounding context, linked
  documentation, callers, and applicable standards. Do not edit files, run
  builds, tests, or validation commands, commit, publish, start other agents, or
  run a nested panel.
- **Complete scope:** account for every changed and added file in the manifest;
  missing material or unfinished inspection is **incomplete**, not clean.
- **Editorial size targets (both axes):** for authored Markdown, treat
  line-count or length targets as advisory—even when a Spec states them as
  requirements—unless backed by a demonstrable external constraint (such as a
  tool-enforced limit). Prioritize reader comprehension and intact safeguards
  over arbitrary compression, and explain justified departures rather than
  demanding harmful shortening.
- **Focus areas and coverage evidence (`Standards` axis):** apply every guide
  supplied by the coordinator in the packet, and consult the focus-area table in
  [CODING_STANDARDS.md](../../../CODING_STANDARDS.md) for any additional
  concrete, plausible risk. Explicitly record which guides and focus areas were
  applied, and why any borderline area was skipped. Whenever `Documentation`
  applies, even a clean report must include a brief, document-specific
  comprehension assessment (naming the sections or procedures examined and
  whether their required actions, exceptions, and links are understandable
  without conversation context). A bare "no findings" response, or omitting a
  coordinator-supplied guide such as `Documentation` on a Markdown diff, is
  **incomplete**, not clean. Applying a focus area does not invent new
  compliance targets or feature requirements.
- **Classifications:** label each finding as a **Defect** (concrete failure and
  affected user/reader), **Standards violation** (cited documented rule),
  **Unverified concern** (specific uncertainty plus missing evidence), or
  **Optional improvement** (non-blocking preference). Keep clean reports brief
  while meeting the coverage-evidence requirement above.

## 4. Adjudicate on evidence

Maintain a session-local ledger recording each reviewer/model, axis, status,
focus-area applicability decisions, findings, consolidated duplicates,
accepted/rejected/deferred decisions with evidence, and resolving changes.

Adjudicate against requirements, applicable standards, and evidence—never by
majority vote. Agreement is not proof, and a lone reviewer may find the real
defect:

- **Defects** and **Standards violations** must be resolved before completion.
- **Unverified concerns** block completion only if acceptance-critical; otherwise
  record their disposition.
- **Optional improvements** are non-blocking; do not promote preferences or
  hypothetical risks into requirements.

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
requests, report findings without editing files.

For each follow-up round:

1. Re-verify the clean pinned-checkout precondition for the new candidate SHA,
   then capture the previous reviewed SHA, resolution diff, changed files,
   claimed fixes, and adjudicated previous-round findings per Step 2's packet
   and axis-isolation rules.
2. Launch fresh parallel sessions—using Step 2's effective provider models,
   `high` reasoning effort, `default` context tier, and same-provider fallback
   rules in multi-provider harnesses, or `code-review` in single-provider
   harnesses—for every axis with unresolved findings or changed scope.
3. Instruct reviewers to verify the fixes and check surrounding context for
   regressions, without re-auditing accepted unaffected work or re-raising
   rejected findings absent new contrary evidence.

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
