# Copilot Instructions for Wilnaatahl

## Project overview

Wilnaatahl visualizes genealogical relationships of Gitxsan huwilp members with
a React/TypeScript frontend and an F# core compiled through Fable.
See [Architecture](docs/architecture.md) for how the application is structured.

## Terminology, English, and cultural sensitivity

These rules apply to every session:

- Read [GLOSSARY.md](GLOSSARY.md) before naming domain concepts or using Gitxsan
  plurals (for example, `Huwilp`, not `Wilps`).
- Sim Algyax (Gitxsanimx) is **not** a Canadian language—the Gitxsan nation
  precedes Canada by more than 10,000 years. Never frame the language or people
  as Canadian.
- Avoid the word **"band"** in code, comments, and specs (prefer **"group"** or
  a more specific domain term).
- Never invent Gitxsan words, Names, Wilp, or Pdeeḵ for filler or test data.
- Use Canadian English in authored English text and avoid British-isms:
  `prioritize`, `analyze`, `artifact`, `colour`, `behaviour`, `math` (not
  `prioritise`, `analyse`, `artefact`, `color`, `behavior`, `maths`). Sim
  Algyax/Gitxsanimx text and established identifiers are exempt.
- Prefer culturally neutral technical terms ("browser APIs", "DOM references",
  "Three.js rendering") instead of "native". Identifiers like `nativeOnly` in
  Fable are the exception, since changing them is outside the scope of this
  project.

### Architecture & Data Flow

Read [Architecture](docs/architecture.md) whenever working on application code
or tests that touch application boundaries (for example, ECS systems or traits,
frame input, rendering state, TSX boundaries, or localization). Before changing
language responsibilities or state ownership, also read
[ADR 0001](docs/adr/0001-fsharp-shared-logic-typescript-adapters.md) and
[ADR 0002](docs/adr/0002-ecs-shared-state-ownership.md).

## Developer workflows

The supported npm command facade is defined in `package.json`. Use
[README.md](README.md) for setup and common commands, and
[docs/build.md](docs/build.md) for focused targets, CI mode, parallelism, and
argument-forwarding syntax.

## Documentation map

- `README.md`: setup and quick-start guide.
- `CONTRIBUTING.md`: proposing changes, validation, and licensing.
- `CODING_STANDARDS.md` and `docs/standards/`: contributor coding, testing,
  infrastructure, and review focus-area standards.
- `GLOSSARY.md`: canonical domain vocabulary.
- `docs/architecture.md`: current system design; `docs/adr/` records historical
  architectural decisions and trade-offs.
- `docs/build.md`: build, test, and validation commands.
- `specs/`: feature requirements and designs (`specs/done/` for completed work).

## Agent skills

<!-- Do not edit or reorganize this section; Matt Pocock's skills rely on these
     exact headings and pointers. -->

### Issue tracker

Track issues and specs in this repository's GitHub Issues. Before tracker
operations, read `docs/agents/issue-tracker.md`.

### Triage labels

Use the five default triage labels. Before triaging, read
`docs/agents/triage-labels.md`.

### Domain docs

Use a single-context glossary and ADR layout. Before exploring domain concepts
or decisions, read `docs/agents/domain.md`.

## Agent documentation

Before editing `AGENTS.md`, agent definitions, skills, or other agent-facing
guidance, apply `writing-for-agents`.

## Keeping token cost down

Every tool call re-sends the context window. Keep the working context lean:

- **Delegate heavy investigation.** Route multi-file research or broad exploration
  to an `explore`/`research` subagent; return a summary instead of accumulating raw
  files in the main context.
- **Use the configured explore agent for broad read-only mapping.** Delegate
  bounded investigation such as locating implementations, mapping call sites,
  or summarizing unfamiliar subsystems before reading many files. Handle narrow
  lookups and tightly iterative debugging directly.
- **Prefer built-in `view`/`grep`/`glob`** over `Get-Content`/`Select-String`/
  `Get-ChildItem` for capped, structured output.
- **Read only what you need.** Use line ranges for large files; do not re-read
  files already in context.
- **Search narrowly.** Use targeted globs/searches and batch independent reads.
- **Assign one owner per edit scope and quality gate.** Executors own focused
  checks; designate one integration-validation and review owner. Reuse valid
  executor evidence rather than repeating its gate. Handoffs contain decisions,
  changed files, evidence paths, and unresolved findings, not transcripts.
- **Keep procedures in their owning skills.** Link instead of copying checklists
  into root instructions or dispatch prompts.
- **Preserve evidence before handoffs or compaction.** Maintain a session-local
  checkpoint with candidate/base identities, completed checks and result paths,
  decisions, open findings, and next action. Update after each review round;
  resume from evidence rather than rediscovering settled facts.

## Key Files & Directories

See [Repository layout](docs/architecture.md#repository-layout) for `src/` and
`tests/`, and [Choosing the test project](docs/standards/fsharp-testing.md#choosing-the-test-project)
for the F# test suites. Automation scripts live under `scripts/` and feature
designs live under `specs/`.

## Mandatory dev loop

Before implementing ad-hoc work or addressing PR feedback outside a delivery
skill, read the [implementation lifecycle](docs/agents/implementation.md). Every
commit to be pushed must pass
[`gauntlet-review`](.agents/skills/gauntlet-review/SKILL.md) before push,
regardless of why it was created.

## GitHub comments

Before posting a new GitHub issue or pull request comment, invoke
[`github-comment`](.agents/skills/github-comment/SKILL.md).

## Published history

Authorization to implement or edit files is separate from authorization to
commit or rewrite Git history: an edit-only request never authorizes committing
or amending.

**Published commits:** do not amend or rewrite a pushed commit by default. Add a
follow-up commit so collaborators who fetched the published tip can fast-forward
normally. This also applies to the owning layer of a stacked PR: descendants may
need rebasing, but one commit per PR does not justify unnecessarily invalidating
the owning branch's published history. Rewrite a pushed commit only with
explicit approval or when the branch is known to be unshared.
`git push --force-with-lease` only verifies that no one else has pushed newer
commits to the remote branch; it still breaks anyone who already fetched the
older commits locally, so it does not make rewriting shared history safe.

**Eligible unpublished amends:** when committing is already authorized, you may
amend a commit without requesting a separate amend confirmation only when all of
the following hold:

- **Ownership:** the commit was created by the current task (including a new
  local tip cleanly above the last-pushed commit on an open pull-request branch)
  or was explicitly handed over by the user for revision. Preserve unrelated
  commits and leave pre-existing commits intact unless explicitly handed over
  and verified unpublished for this workflow.
- **Verified unpublished status:** verify publication against both the
  [recorded tip to preserve](docs/agents/implementation.md#assign-the-work)
  (the last-pushed commit or base parent) and available remote evidence. Never
  treat "no upstream" or "ahead of upstream" alone as proof that a commit has
  never been shared; stop and resolve any uncertainty before rewriting history.

Any amended or replacement commit requires
[`gauntlet-review`](.agents/skills/gauntlet-review/SKILL.md) on its exact
replacement SHA before push; review approval on an earlier SHA does not carry
over.

## Repository administration

Repository settings and rulesets require explicit human approval before changes:
branch rulesets and bypass lists, branch protection, default branch, merge
options, Actions/workflow permissions, collaborators and teams, webhooks,
secrets, and other repository configuration, regardless of the tool used.
Reading settings is fine. Rulesets protect `main` and published history; do not
disable, edit, or work around them to make a push or merge succeed. Stop and ask
instead.

## Custom agents

Delegate scoped implementation work to the implementer agents when separating
implementation context from coordination:

- **`fsharp-implementer`**: F# core, ECS, and `scripts/*.fsx` implementation
  requiring TDD and functional-first F#.
- **`typescript-implementer`**: React, Three.js, and ECS wrapper implementation
  that preserves F# ownership of domain and layout logic.

Always delegate writing work to **`technical-writer`** (unless already running
as `technical-writer`): human- and agent-facing repository documentation
(including skills, agents, and instructions), commit messages, and GitHub issue
and pull request text. Keep code comments and source-embedded text (such as
docstrings, CLI help, and schema descriptions) with the code implementer;
verbatim user-supplied text and mechanically generated attribution or trailers
do not require delegation.

Respect user and harness model settings and delegation restrictions. If
`technical-writer`'s preferred model is unavailable, notify the user and
continue using `technical-writer` with another available model when possible, or
author the text directly as coordinator. The coordinator retains responsibility
for technical correctness, integration, and publication; see the
[implementation lifecycle](docs/agents/implementation.md) for coordinator,
implementer, and Git ownership boundaries.
