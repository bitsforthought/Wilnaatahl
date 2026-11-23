---
name: gauntlet-review
description: >-
  Review committed changes for project completion, or review a branch or PR
  since a fixed point, across Spec and Standards axes with diverse models
  when the harness supports multiple model providers.
---

# Gauntlet review

You are the coordinator. Review all committed changes intended for one PR
together—one stack layer, a standalone task, or a complete integration branch.
A delegated task's completion is not automatically a separate review boundary.

This skill is the repository's completion review. Explicit user requests for
`code-review` still use that skill directly, though its single-model output
does not replace completion review when multiple model providers are available.
For implementation workflows, the [implementation lifecycle](../../../docs/agents/implementation.md)
covers validation, commits, and safe publication. Review-only requests do not
authorize edits, commits, or publication.

## 1. Pin the inputs and discover the Spec

Use the fixed point the user supplied (commit, branch, tag, or merge-base), or
the lifecycle's recorded review base. If neither is available, ask for it.
Confirm the fixed point resolves and the diff is non-empty before dispatching
reviewers:

```text
git rev-parse <fixed-point>
git diff <fixed-point>...HEAD
git log <fixed-point>..HEAD --oneline
```

Record the fixed-point SHA, actual merge-base, and candidate SHA (plus the
parent tip for a stacked layer). Review committed changes only, including every
in-scope new file; pending in-scope edits must be committed before dispatch.

Follow [`code-review`](../code-review/SKILL.md) for Spec discovery (commit issue
references, user-supplied path, or matching file under `docs/`, `specs/`, or
`.scratch/`). If none is found, ask where the Spec is; if the user confirms none
exists, record **no spec available** and skip the `Spec` axis. Do not require
Plan mode or invent a chat-requirements contract. An inaccessible referenced
Spec is missing evidence, not `no spec available`, and a skipped `Spec` axis is
not evidence of Spec compliance.

## 2. Select models and prepare the packet

### Model policy

**Prefer standard-cost models. NEVER use fast or premium variants unless asked.**

- **Multi-provider harness** (such as GitHub Copilot CLI): select three
  standard-cost models from different providers—one Anthropic, one OpenAI, and
  one Google. Honour explicit user model preferences while keeping provider
  diversity. If a model is unavailable or cannot complete inspection, fall back
  to another standard-cost model from the same provider; escalate if no complete
  review can be obtained for that provider. Do not ask the user to pick routine
  models.
- **Single-provider harness** (such as Claude Code or OpenAI Codex): skip the
  multi-provider fan-out and invoke [`code-review`](../code-review/SKILL.md)
  directly, then proceed to Step 4 for adjudication and fix rounds.

### Candidate packet and validation check

Keep review artifacts in session storage outside the repository unless requested.
Save a machine-generated diff, status, commit list, source manifest, immutable
candidate files from the pinned Git tree (including added files), relevant base
files, discovered Spec, and supplied validation results/log paths. Pass file
paths and a concise scope rather than pasted transcripts.

Verify that supplied validation evidence matches the pinned candidate (including
formatting and generated output), not an older `HEAD`. Follow
[`validate-change`](../validate-change/SKILL.md#scope-and-reuse) when deciding
whether earlier validation runs are still valid: for Fable code changes, `.NET`
tests alone miss invalid emitted TypeScript, and TypeScript tests alone do not
exercise the `.NET` implementation. Request additional validation runs only when
the existing checks leave a specific risk uncovered. Keep the candidate
unchanged during a round; unreadable material or unfinished inspection is
**incomplete**, not clean.

## 3. Dispatch flat parallel reviewers

Read [`code-review`](../code-review/SKILL.md) to pick up its Standards
discovery rules, Fowler smell baseline, and `Standards` / `Spec` briefs.

In a multi-provider harness, launch up to **6 fresh leaf sub-agents in parallel**
in one turn—3 for `Standards` (Anthropic, OpenAI, Google) and 3 for `Spec`
(Anthropic, OpenAI, Google; omitted when **no spec available**). Never reuse a
session across axes or rounds, and never let reviewers launch nested panels.

Give every reviewer:

- Its single assigned axis (`Standards` or `Spec`), pinned base/merge-base/candidate
  SHAs, packet paths, and relevant standards or Spec paths.
- The brief from `code-review/SKILL.md`, plus these read-only reviewer rules:
  - **Read-only:** do not edit files, run builds, tests, or validation commands,
    commit, publish, start other agents, or run a nested panel. Inspect only the
    pinned packet, not a mutable worktree.
  - **Complete scope:** account for every changed and added file in the manifest;
    missing material or unfinished inspection is **incomplete**, not clean.
  - **Focus areas (`Standards` axis):** consult the focus-area table in
    [CODING_STANDARDS.md](../../../CODING_STANDARDS.md) and its linked guides in
    `docs/standards/`. Apply a focus area only when the change introduces a
    concrete, plausible risk in that area; skip borderline areas and record the
    reason. Applying a focus area does not invent new compliance targets or
    feature requirements.
  - **Classifications:** label each finding as a **Defect** (concrete failure and
    affected user/reader), **Standards violation** (cited documented rule),
    **Unverified concern** (specific uncertainty plus missing evidence), or
    **Optional improvement** (non-blocking preference). Keep clean reports brief.

Current-round reports stay private to you until every assigned reviewer
completes. Do not adjudicate or edit the candidate before all reviewers return,
and never count a failed or incomplete session as clean.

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

If experimental evidence contradicts a requested rationale in a way that affects
correctness or safety, explain the evidence and resolve the decision with the
user before making that change.

## 5. Run fix rounds and finish

For implementation work, return accepted fixes to the responsible edit owner;
the lifecycle requires matching validation and a follow-up commit before the
next review round. For review-only requests, report findings without editing
files.

For each follow-up round:

1. Capture the previous reviewed SHA, resolution diff, changed files, claimed
   fixes, and adjudicated previous-round findings.
2. Launch fresh parallel sessions (3 standard-cost models from different
   providers per affected axis in multi-provider harnesses, or `code-review` in
   single-provider harnesses) for every axis with unresolved findings or changed
   scope.
3. Instruct reviewers to verify the fixes and check surrounding context for
   regressions, without re-auditing accepted unaffected work or re-raising
   rejected findings absent new contrary evidence.

Allow **at most five rounds total**:

- Stop early when a complete round finishes with no genuine findings or
  acceptance-critical uncertainties remaining and all deferrals resolved.
- Escalate unresolved findings after round five, repeated disagreement, or lack
  of progress; never start round six or declare unfinished work complete.

Record the accepted base and reviewed commit SHAs, axis and focus-area
decisions, session results, ledger and validation paths, and round count. If
unpublished checkpoints are later squashed into a single publication commit, the
lifecycle verifies that the Git tree is identical to the reviewed commit; when
the tree, review base, and acceptance criteria are unchanged, that squash needs
no new review.

Report a concise consolidated summary to the user: completion or blocked status,
axis and skipped/incomplete states, genuine findings, and key decisions. Keep
clean reports short and never dump raw reviewer transcripts verbatim.
