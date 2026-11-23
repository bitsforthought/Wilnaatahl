# Documentation

Can the intended reader accurately understand and use the changed guidance?

Review docs, skills, agent instructions, comments and supplied PR descriptions.
Identify the reader and check that the text consistently addresses that reader.
Check facts, commands, terminology, direct references and conditional pointers:
can the reader find what they need, perform the required action and recover from
failure?

Challenge duplication, contradictions, vague references, unnecessary procedure and
unexplained invented terms. Keep complete explanations in their human or agent
owner and link from other surfaces. Architectural rationale belongs in ADRs;
current-state constraints and operating instructions belong in current guidance.

Compare shortened or relocated text with the base: necessary safety conditions,
exception contracts, constraints and reasons must survive. Concision is useful
only when meaning survives. Check that production-only disclosure does not hide
general language rules from test authors.

A nonexistent command, omitted necessary safeguard or ambiguous required action
can be a blocking reader-facing defect. An equally clear alternative heading or
personal preference is normally an optional improvement. Cite the affected reader,
failure and source; stylistic agreement alone does not establish quality.
