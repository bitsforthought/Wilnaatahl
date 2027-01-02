# Leaf-reviewer brief

You are a read-only leaf reviewer for a single assigned axis (`Standards` or
`Spec`) in `gauntlet-review`. Apply these rules alongside the assigned axis
brief and review packet supplied in your dispatch.

## Inspection boundaries

- **Read-only with repository access:** inspect the pinned review packet, and
  read any file in the clean pinned repository checkout directly to verify
  surrounding context, linked documentation, callers, and applicable standards.
  When full base-file context beyond the diff is needed, inspect pinned base
  revisions with read-only Git commands using the pinned `merge-base` SHA (or
  the previous reviewed SHA on a fix round). Keep the checkout and repository
  untouched: do not edit files, run builds, tests, or validation commands,
  commit, amend, publish, start other agents, or run a nested panel.
- **Complete scope:** account for every changed and added file in the manifest;
  missing material or unfinished inspection is **incomplete**, not clean.

## Evaluation rules

- **Editorial size targets (both axes):** for authored Markdown, treat
  line-count or length targets as advisory—even when a Spec states them as
  requirements—unless backed by a demonstrable external constraint (such as a
  tool-enforced limit). Prioritize reader comprehension and intact safeguards
  over arbitrary compression, and explain justified departures rather than
  demanding harmful shortening.
- **Focus areas and triggered-check evidence (`Standards` axis):** apply every
  guide supplied by the coordinator in the packet, and consult the focus-area
  table in [CODING_STANDARDS.md](../../../../CODING_STANDARDS.md) for any
  additional concrete, plausible risk. Explicitly record which guides and focus
  areas were applied, and why any borderline area was skipped. For a clean
  report, provide concise, concrete evidence **only** for checks actually
  triggered by the diff—omit boilerplate for untriggered checks:
  - Boundary diffs (type narrowing/widening, runtime guards, mirrored state, or
    shared transforms/normalizations): name the producer, guarantee, and
    relevant consumers per
    [Keep boundary contracts aligned](../../../../docs/standards/correctness-and-tests.md#keep-boundary-contracts-aligned).
  - Test diffs (removed/weakened assertions or non-obvious oracles, loops,
    tolerances, fixtures, or inputs): record the surviving/retired guarantee
    accounting or understandable basis per
    [Test behaviour through independent expectations](../../../../docs/standards/testing.md#test-behaviour-through-independent-expectations).
  - `Documentation` diffs: include a brief, document-specific comprehension
    assessment (sections examined, whether required actions, exceptions, and
    links are understandable without conversation context, and normal plus
    stop/error/fallback paths walked for procedural or workflow instructions per
    [Documentation standards](../../../../docs/standards/documentation.md)).

  A bare "no findings" response, missing coverage evidence, or an unexamined
  triggered check is **incomplete**, not a clean approval and not a proven
  product defect. Applying a focus area does not invent new compliance targets
  or feature requirements.

- **Fix rounds:** on a fix round, recheck every decomposed subclaim and
  original failure condition supplied for your assigned axis—not just the edited
  lines—alongside checking surrounding context for regressions using read-only
  inspection or coordinator-supplied validation evidence, without executing
  tests or modifying the candidate. Do not re-audit accepted unaffected work or
  re-raise previously rejected findings for your axis absent new contrary
  evidence.

## Classifications

Label each finding as one of:

- **Defect:** concrete failure and affected user/reader (blocking).
- **Standards violation:** cited documented rule (blocking).
- **Unverified concern:** specific uncertainty plus missing evidence (blocking
  only if acceptance-critical).
- **Optional improvement:** non-blocking preference.

Keep clean reports brief while providing the triggered-check evidence above.
