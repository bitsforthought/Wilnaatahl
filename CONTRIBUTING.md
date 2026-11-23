# Contributing to Wilnaatahl

Thank you for helping. This guide explains how to propose a change and what has
to pass before it can be merged.

## Proposing a change

1. Fork the repository and create a branch in your fork.
2. Set up the development environment as described in the
   [README](README.md#development-instructions).
3. Make your change. Keep each pull request focused on one concern.
4. Run the validation gate locally (see below).
5. Open a pull request against `main`.

Contributors outside the project cannot push branches to this repository, so
pull requests come from forks.

## The validation gate

Every pull request runs the **Validate** workflow on Ubuntu and Windows. It runs
the same checks you can run locally: formatting, linting, type checking, the F#
and TypeScript test suites, and the coverage gates. The checks named
`Validate (ubuntu-latest)` and `Validate (windows-latest)` must pass before a
pull request can be merged.

To reproduce the gate locally, run:

```text
npm run init
npm run validate
```

`npm run validate` applies enabled F# refactorings, formats files in place, and
raises the coverage baseline in `coverage-baseline.json` when coverage improves;
commit those changes with your work. In CI the same gate only checks: it fails
on unformatted files or on any coverage regression, and never writes either. See
[`docs/build.md`](docs/build.md) for focused targets and CI mode.

Coverage may not decrease. Add tests for new behaviour rather than lowering the
baseline.

The first time you contribute, a maintainer must approve the workflow run
before it starts. This is a GitHub safeguard for pull requests from outside
contributors, not a judgment of your change.

## Review

Every pull request needs an approving review from a code owner (see
[`.github/CODEOWNERS`](.github/CODEOWNERS)). Pushing new commits after approval
dismisses the approval, so the latest changes are always reviewed. Pull requests
are merged by squash or rebase; `main` keeps a linear history.

## Conventions

Follow [CODING_STANDARDS.md](CODING_STANDARDS.md), the shared contributor entry
point for terminology, source hygiene, code quality, language conventions,
testing, and documentation ownership. It links general language guidance for
both production and tests, with separate production and testing references.
Read [current architecture](docs/architecture.md) before changing language or
state boundaries; ADRs retain the rationale.

## Commit messages

Every commit message has a concise subject followed by at least one descriptive
body paragraph. Brevity means omitting noise, not the context a reviewer needs
to understand the change.

- Write an imperative subject summarizing the commit's purpose, without a final
  period.
- After a blank line, explain both **what changed** and **why** in at least one
  paragraph. Name the motivating behaviour, constraint, defect, or design decision.
- Include non-obvious compatibility concerns, preserved behaviour, and deliberate
  trade-offs when they matter. Leave routine implementation details to the diff.
- Avoid lists of changed files, repeated identifiers visible in the diff, and
  exhaustive change logs.
- Keep each commit focused enough for one subject and a short body to describe it.
- Wrap every line at a maximum of 80 columns.
- Describe only what the commit actually contains, not planned follow-up work or
  unstaged changes.

For example:

```text
Improve import error messages

Normalize arbitrary rejected values without allowing hostile string conversion
to hide the original read failure. Preserve useful Error-like messages and JSON
diagnostics while retaining a safe fallback for unprintable values.
```

`Add tests` is too vague; a bullet-by-bullet narration of every assertion is too
detailed. Explain the behavioural guarantee the tests add and why it matters.

## Published history

Do not amend a commit after its branch has been pushed by default. Add a
follow-up commit so collaborators who fetched the published tip can fast-forward
normally. This also applies to the owning layer of a stacked PR: descendants may
need rebasing, but one commit per PR does not justify unnecessarily invalidating
the owning branch's published history.

Rewrite a pushed commit only with explicit approval or when the branch is known
to be unshared. `force-with-lease` protects remote updates, not collaborators'
existing local references.

## Repository administration and security

Repository settings and rulesets require explicit human approval before changes:
branch rulesets and bypass lists, branch protection, default branch, merge
options, Actions/workflow permissions, collaborators and teams, webhooks,
secrets, and other repository configuration, regardless of the tool used.
Reading settings is fine. Rulesets protect `main` and published history; do not
disable, edit, or work around them to make a push or merge succeed. Stop and ask
instead.

## Licence

Wilnaatahl is licensed under the AGPL-3.0 with an additional restriction against
commercial use; see [`LICENSE`](LICENSE). By submitting a contribution, you
agree that it is licensed under the same terms.
