# Security standards

This guide outlines what contributors and reviewers check when a change carries
a concrete security or data-safety risk. Apply it when a change crosses trust
boundaries, handles untrusted input, alters permissions or dependencies, touches
sensitive information, or prescribes operational commands with destructive
consequences.

## What to examine

- **Input handling and trust boundaries:** Trace how external input (such as
  imported genealogical files, URLs, or CLI arguments) is parsed, validated, and
  passed onward. Look for injection vectors, unsafe path handling, or
  unvalidated assumptions about external data.
- **Process execution:** Build and helper scripts pass arguments as structured
  lists rather than concatenated shell command strings (see
  [infrastructure standards](infrastructure.md)).
- **Dependencies:** Vet new dependencies for maintenance health and licence
  compatibility before adoption.
- **Sensitive information:** Ensure logs, test fixtures, and generated artifacts
  do not leak credentials, tokens, or private user data.
- **Operational safety:** Operational documentation and scripts can carry the
  same risks as application code. Check prescribed commands for destructive side
  effects (such as discarding uncommitted work), unvetted downloads, or false
  safety claims.

## Distinguishing concrete risks from speculation

Tie every security finding to a realistic input, actor, or instructed action and
name the affected user and concrete consequence. Record missing evidence as an
uncertainty rather than claiming a proven vulnerability, and avoid introducing
unrelated compliance requirements.
