# Security

Does the change introduce exploitable behaviour, unsafe sensitive-information
handling or unsafe prescribed operations?

Trace changed trust boundaries and data flows. Check input interpretation,
authorization, injection, path/file handling, sensitive values in logs or artifacts,
dependency execution and permissions where relevant. Operational docs and agent
instructions can expose the same risks as executable code: inspect destructive
commands, unvetted downloads, secret handling and claimed safety preconditions.

Tie a defect to a realistic actor/input or a concrete unsafe instructed action and
its affected user. State uncertainty when supporting evidence is missing.
Avoid speculative vulnerability claims or new compliance obligations. This
read-only assignment authorizes inspection, not exploit execution, dependency
installation, destructive operations or repository-setting changes.
