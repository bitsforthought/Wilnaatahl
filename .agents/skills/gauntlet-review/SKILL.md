---
name: gauntlet-review
description: "Review Wilnaatahl changes for project completion, or review a branch, PR, or changes since a fixed point. Routes eight review axes by changed behaviour and risk, with independent Anthropic, OpenAI and Google reviewers for each applicable axis."
---

# Gauntlet review

You are the coordinator. Review all changes intended for one PR together: one
stack layer, a standalone task, or the complete integration branch. A delegated
task's completion is not automatically a separate review boundary.

This is Wilnaatahl's completion review. Explicit requests for vendor
`code-review` still use that unchanged skill; its Standards/Spec report does not
replace this review. For implementation, the
[lifecycle](../../../docs/agents/implementation.md) owns validation, commits and
safe publication. This skill also supports review-only requests; it does not
authorize edits, commits or publication.

## 1. Pin the inputs

Use the fixed point the user supplied (commit, branch, tag or merge-base).
For implementation, use the lifecycle's recorded review base. If neither is
available, ask for the fixed point. Confirm it resolves and the diff is nonempty
before dispatch:

```text
git rev-parse <fixed-point>
git diff <fixed-point>...HEAD
git log <fixed-point>..HEAD --oneline
```

Record the fixed-point SHA, actual merge-base and candidate SHA. For a stacked
layer, also record its parent tip. Pin the same candidate for every reviewer.
Include every in-scope change, including new files. Completion review requires
committed changes; pending in-scope edits make it not ready. For an explicit
work-in-progress review, capture pending edits and added files in an immutable
snapshot, identify that content separately from `HEAD`, and report that it is
not completion evidence.

### Spec discovery

Follow vendor `code-review` discovery in this order:

1. Issue references in commit messages (`#123`, `Closes #45`, GitLab `!67`,
   etc.), fetched using the [tracker guide](../../../docs/agents/issue-tracker.md).
2. A path the user passed as an argument.
3. A spec under `docs/`, `specs/` or `.scratch/` matching the branch or feature.
4. If none is found, ask where the Spec is. If the user says none exists, record
   **no spec available** and skip Spec reviewers.

Do not require Plan mode or introduce a separate chat-requirements contract.
An inaccessible referenced Spec is missing evidence, not confirmation that no
Spec exists. A skipped Spec review is not evidence of Spec compliance.

### Standards discovery

Find all documents that govern the changed scope, starting with
[CODING_STANDARDS.md](../../../CODING_STANDARDS.md) and
[CONTRIBUTING.md](../../../CONTRIBUTING.md). Follow their applicable architecture,
language, production and testing pointers, plus scoped instructions and task
procedures. General coding and language rules also apply to tests; production-only
references need not be loaded for test-only work.

Record the applicable sources and acceptance criteria. A documented rule
overrides a general style heuristic. Naming an axis adds no feature requirement,
compliance target or universal performance budget.

## 2. Route all eight axes

Use the **changed behaviour and risk**, not just filenames. A change to an F#
system can change interaction; instructions can prescribe unsafe operations.
Record applicable/not applicable and a short reason for every axis. Spec also
has the separate **no spec available** state. Do not launch empty reviews.

| Axis                  | Apply when the change affects…                                                                                                       | Reviewer guide                                              |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------- |
| Standards             | Any scope with applicable contributor rules or task constraints.                                                                     | [Standards](reviewers/standards.md)                         |
| Spec                  | A discovered originating Spec and its requirements or scope.                                                                         | [Spec](reviewers/spec.md)                                   |
| Correctness and tests | Executable behaviour, configuration, tool-consumed instructions, prescribed operations or claims about test guarantees.              | [Correctness and tests](reviewers/correctness-and-tests.md) |
| Security              | Trust boundaries, sensitive information, permissions, dependencies, data handling or prescribed operations with safety consequences. | [Security](reviewers/security.md)                           |
| Performance           | Resource use or responsiveness: hot paths, allocation, queries, I/O, rendering, concurrency or costly/repeated tool orchestration.   | [Performance](reviewers/performance.md)                     |
| Accessibility         | Operable controls or conveyed information: keyboard, focus, assistive technology, semantics, visual/audio cues or alternative input. | [Accessibility](reviewers/accessibility.md)                 |
| Usability             | User or contributor tasks, interaction, outcomes, error communication, setup or recovery workflows.                                  | [Usability](reviewers/usability.md)                         |
| Documentation         | Guidance in docs, skills, agent instructions, comments, or supplied PR descriptions.                                                 | [Documentation](reviewers/documentation.md)                 |

Standards asks whether a documented rule is followed; the quality axes examine
the resulting experience. One issue can span both. Consolidate it rather than
making the reader answer it twice.

## 3. Prepare readable, candidate-specific evidence

Keep review artifacts in session storage, outside the repository unless requested.
Save a machine-generated diff, status, commit list and source manifest; immutable
candidate files from the pinned tree, including added files; relevant base
versions and surrounding source; discovered standards and Spec; acceptance
criteria and consequential decisions; validation results and log paths.
Material must permit complete-scope inspection without shell or Git access.
Pass paths and a short scope instead of pasted transcripts.

Check that supplied validation evidence describes the captured content,
including formatting/generated changes, not merely an older `HEAD`. Changed
content or comparison base needs matching evidence before acceptance. Keep the
candidate unchanged during a round. Unreadable material or unfinished inspection
is **incomplete**, not clean.

For a fix round, also capture the previous reviewed SHA, resolution diff, changed
files, claimed fixes, adjudicated previous-round findings and all unresolved
findings with supporting material. Accepted, unaffected inspection remains
usable only while its scope, comparison base and requirements remain unchanged.

## 4. Dispatch independent reviewers

Automatically select supported models: one Anthropic, one OpenAI and one Google
for **each applicable axis**. Honour explicit model preferences while retaining
family diversity. Use a supported same-family fallback if a model is unavailable
or cannot complete inspection; escalate if no complete same-family review can
be obtained. Do not ask the user to choose routine panel models.

Start three fresh ordinary sub-agent sessions per applicable axis. Each session
gets exactly one axis and a read-only assignment; it does not launch a nested
review. Eight applicable axes require **24 independent sessions**. Never reuse a
session for another axis or a later fix round.

Each assignment includes:

- Axis, scope, fixed point/merge-base and candidate identifiers.
- Packet paths, relevant source context, standards, discovered Spec and supplied
  evidence, with the manifest needed to account for the complete scope.
- The [shared reviewer guide](reviewers/shared.md) and that axis's guide.
- For fixes, the previous-round findings and resolution material.

Current-round reports are private to you. Launch independent assignments before
sharing or adjudicating any results; reviewers receive no peer reports from
their current round. Previous-round findings guide fix inspection but are not
proof that a fix works.

Wait for every assigned reviewer before adjudicating or changing the candidate.
A failed or incomplete session is not a clean result. Supply missing evidence
or use same-family fallback to obtain complete inspection. Lack of progress
requires escalation, not indefinite retries or omission of that family.

## 5. Adjudicate findings, not votes

Each reviewer returns compact axis status and details only findings or incomplete
inspection, using the shared guide's classifications:

| Classification       | What establishes it                                                                            | Treatment                                                                  |
| -------------------- | ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Defect               | A concrete failure and affected user or reader, supported by source/evidence.                  | Resolve before completion.                                                 |
| Standards violation  | An applicable documented rule and the conflicting change.                                      | Resolve before completion.                                                 |
| Unverified concern   | A specific uncertainty, clearly not a proven defect.                                           | Resolve acceptance-critical uncertainty; otherwise record its disposition. |
| Optional improvement | A preference or beneficial alternative without a violated requirement or demonstrated failure. | Non-blocking.                                                              |

A reviewer that finds its own assigned axis inapplicable reports **no issues —
not applicable**, with a short reason. It does not reassess assignments to other
axes. Distinguish this result from clean inspection, missing Spec and incomplete
inspection.

Maintain a session-local ledger: reviewer/session/model/family, axis and status,
finding and classification, consolidated duplicates, accepted/rejected/deferred
decision with evidence, and the change resolving an accepted finding.
Adjudicate using requirements, applicable standards and evidence. Agreement is
not evidence, and a single reviewer can identify the real defect. Do not turn
hypothetical risks or preferences into requirements.

Resolve a consequential disagreement with requirements or experimental evidence.
If evidence contradicts a requested rationale in a way affecting correctness or
safety, explain it and obtain the user's decision before the consequential change.
Escalate unresolved acceptance-critical uncertainty rather than calling it clean.

## 6. Review fixes and finish

For implementation, return accepted fixes to the responsible edit owner; the
lifecycle requires matching validation and a follow-up commit before fix review.
For a review-only request, report findings without making unauthorized changes.

Reroute the fix delta and include every axis with unresolved findings. Run three
fresh family-diverse sessions for each selected axis. Inspect fixes and enough
context to catch regressions; do not re-audit accepted, unaffected work or re-raise
rejected findings without new contrary evidence.

Allow **five rounds total**. Stop after a complete clean round with no genuine
findings or acceptance-critical uncertainties remaining. Resolve all deferred
findings as accepted or rejected. Escalate unresolved findings after round five,
repeated disagreement or lack of progress; do not begin round six or declare
unfinished work complete.

Record accepted base and reviewed SHA/content identity, applicability for all
eight axes, complete session results, ledger and validation paths, and round
count. For implementation, the lifecycle verifies any same-tree publication
squash and records reviewed and publication SHAs. That verified identity change
alone needs no new review; changed content, base or criteria does.

Give the user a compact consolidated result: completion/blocked status,
applicability and missing/incomplete states, genuine unresolved findings and
important decisions. Keep clean reports short; do not paste all panel reports or
repeat duplicate issues. Review evidence, not a branch name, commit or model
consensus, establishes acceptance.
