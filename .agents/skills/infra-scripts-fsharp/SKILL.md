---
name: infra-scripts-fsharp
description: >-
  Apply infrastructure coding and testing standards when changing `scripts/*.fsx`
  automation scripts or the `package.json` npm script facade.
---

# Change infrastructure scripts

Read [CODING_STANDARDS.md](../../../CODING_STANDARDS.md),
[general F# standards](../../../docs/standards/fsharp.md), and
[infrastructure standards](../../../docs/standards/infrastructure.md). When
adding or changing behavioural self-tests for scripts, also read
[shared testing standards](../../../docs/standards/testing.md) and
[F# testing standards](../../../docs/standards/fsharp-testing.md).

Use [Build and Validation](../../../docs/build.md) for target selection and
argument-forwarding syntax. Run `npm run selftest` for focused feedback on
script changes; `npm run validate` runs the same self-tests as part of the full
gate. Because scripts run on both Windows and Linux CI, record which host
platform and mode you actually verified and note any unverified cross-platform
smoke check.

Return changed files, design decisions, focused-check results, and unresolved
concerns to the coordinator. The coordinator owns full validation and review.
