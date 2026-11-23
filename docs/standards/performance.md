# Performance standards

This guide covers performance review for **production application code**—the F#
core compiled through Fable and the TypeScript/React/Three.js frontend. It does
not apply to tests, documentation, or build scripts.

## Focus on browser runtime behaviour

Production code runs in the browser as JavaScript transpiled and bundled from
TypeScript (including Fable output from F#), not on the .NET CLR. Evaluate hot
paths—layout calculation, ECS per-frame updates, Three.js rendering, and React
re-rendering—for realistic graph sizes and 60 fps interaction rather than CLR
micro-optimizations.

## Structurally provable issues vs. unmeasured hypotheses

Wilnaatahl does not yet have a dedicated performance benchmark suite. Until
benchmarks exist, distinguish between problems that are structurally visible in
source and claims that require measurement:

- **Blocking defects (structurally provable):**
  - Quadratic or worse work over unbounded collections on interactive paths
    (such as repeated full-graph traversals or nested scans per frame).
  - Per-frame React `useState` updates driven by `useFrame`, which trigger full
    component re-renders every frame.
  - Redundant full-collection materialization, repeated sorting, or unnecessary
    multi-pass traversals inside hot paths.
  - Per-frame closure allocations inside tight ECS `updateEach` callbacks where
    a named top-level function avoids repeated allocation.
- **Non-blocking observations (unmeasured hypotheses):**
  - Speculative claims about garbage-collection pressure, GPU resource churn, or
    micro-optimizations whose real-world impact has not been measured. Record
    these as unverified concerns or optional improvements rather than blocking
    defects.
  - Shared mutable scratch state is not justified by unmeasured allocation
    savings (see [mutable state](../../CODING_STANDARDS.md#mutable-state-and-simplicity)).

Do not invent universal performance budgets or request speculative
micro-optimizations without concrete evidence of a responsiveness problem.
