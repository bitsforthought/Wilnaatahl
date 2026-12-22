# Documentation standards

This guide defines how Markdown documentation in Wilnaatahl is written and
reviewed. It applies uniformly to every `.md` file—human guides, architecture
documents, standards, specifications, and agent instructions—and to every
Markdown diff regardless of size, including full rewrites, small edits,
follow-up commits, and review fix rounds. It is intended for both contributors
and reviewers. (Code comments follow separate rules; see
[coding standards](../../CODING_STANDARDS.md).)

## Write for your audience

The quality bar for every document is whether its intended reader—without the
author's conversation context—can understand and follow it correctly. Good
technical writing starts with a clear outline, not a list of reminders.
Before drafting, identify who will read the document and what they are trying to
accomplish, outline the narrative flow and key ideas, draft from that outline,
and then edit while reading as if you were that reader.

Tailor tone, structure, and detail to the audience:

- **Human and dual-audience documents** (`README.md`, `CONTRIBUTING.md`,
  `CODING_STANDARDS.md`, `docs/*.md`, `docs/standards/*.md`): explain the _why_
  and use polite, declarative prose. Introduce each document's purpose and
  intended audience in its opening section. Ground abstract rules in concrete
  examples rather than assuming readers already know the codebase.
- **Agent-only documents** (`AGENTS.md`, skills, custom agents, path-scoped
  instructions, `docs/agents/*.md`): keep instructions direct, procedural, and
  lean. Do not mix agent-only workflow rules (such as commit trailers, review
  loops, or context-window management) into human-facing guides.

While tone and level of detail vary by audience, the standards below for
readability, terminology, single-home ownership, and editing review apply
equally to human-facing and agent-facing documentation.

## Test every claim, gap, and term

When writing or reviewing any Markdown file, apply three checks:

1. **Relevance as well as accuracy:** For every statement, ask both _"is this
   correct?"_ and _"does the intended reader need this information here?"_
   Drop accurate trivia, implementation checklists, and summaries of material
   that already lives behind a link.
2. **Assumed background context:** Look for leaps between ideas or unexplained
   references to files, tools, or patterns. Ask _"is it reasonable to expect the
   reader to already know this before reading this document?"_ If not, explain
   the concept briefly or link directly to the guide that does.
3. **Terminology:** For any non-standard term, ask _"has this document
   introduced this term, or is it already standard in the reader's domain?"_
   Use plain language and project glossary terms from
   [GLOSSARY.md](../../GLOSSARY.md); avoid coining internal jargon or reusing
   overloaded words.

## Structure, links, and examples

- **Point directly instead of summarizing or hinting.** When another document
  explains a topic, link to it with a clear label rather than paraphrasing its
  rules, highlighting niche details from it, or hinting at where to look. Let
  the reader follow the link for the full detail.
- **Keep each explanation in one home.** Avoid duplicating rules across files or
  contradicting an authoritative guide. Architectural rationale belongs in ADRs
  under `docs/adr/`; current-state design belongs in `docs/architecture.md`.
- **Use accessible, consistent do/don't examples.** Pair `✅` and `❌` markers
  with explicit text labels (such as `✅ Prefer:` and `❌ Avoid:`) and list
  preferred examples before examples to avoid, so the distinction holds without
  emoji rendering or full screen-reader symbol verbosity.
- **Keep prose coherent.** Use paragraphs for narrative explanation and bullet
  lists for genuine parallel items—not as a grab bag of disconnected reminders.

## Evaluate edits in full surrounding context

Small edits, follow-up commits, and review fix rounds frequently introduce
spliced clauses, awkward wording, or abrupt transitions that look harmless in an
isolated diff hunk yet degrade the finished section. Read every changed line in
the context of its full surrounding paragraph and section—never as an isolated
diff hunk—checking readability, natural phrasing, grammar, terminology, and
narrative coherence across the edited section.

When editing, shortening, or reorganizing existing documentation, check both
sides of the change symmetrically:

- **Preserve comprehension and safeguards:** compare against the previous
  version to verify that necessary safety conditions, exception contracts,
  constraints, and explanations survive—and that a reader can still parse them
  without guessing. Do not treat safeguards as a keyword checklist: concise
  prose and established technical terms are good, but over-compression that
  collapses rules into telegraphic, hard-to-parse clauses, hides decision
  boundaries, or drops concrete examples needed to disambiguate a rule is a
  defect.
- **Preserve single-home links:** inspect linked authoritative documents in the
  repository—even when those targets are unchanged in the diff—to verify that
  added or relocated prose links cleanly instead of duplicating, paraphrasing,
  or summarizing rules owned by the linked home, and does not contradict it.

Treat editorial line-count or length targets for authored Markdown as
advisory—even when a specification phrases them as requirements—unless a
demonstrable external constraint (such as a tool-enforced limit) imposes a hard
cap. Preserve the goal of focus and economy, but prioritize reader comprehension
and intact safeguards; explain a justified departure rather than compressing
away clarity.

## Walk procedural and workflow branches

When writing or reviewing procedural or workflow instructions (such as skills,
implementation lifecycles, or runbooks), walk both the normal execution path and
every affected stop, error, or fallback branch step by step. For each new or
rewritten instruction, verify two properties:

- **Reachability:** no earlier stop condition, guard, or return prevents the
  reader from reaching the instruction on the branch it is meant to govern.
- **Observable effect:** following the instruction produces a concrete decision,
  state change, or output rather than repeating an earlier outcome or stating a
  policy with no operational consequence.

## Blocking defects vs. optional improvements

Treat the following issues in any edited or added Markdown section as blocking
documentation defects:

- A nonexistent command, omitted safety precondition, ambiguous required action,
  or broken link.
- An unreachable procedural instruction, an unwalked stop/error/fallback conflict,
  or a workflow clause with no observable decision or action.
- Unexplained internal jargon or inconsistent terminology that blocks
  comprehension or conflicts with [GLOSSARY.md](../../GLOSSARY.md).
- Duplication, paraphrasing, or redundant summaries of rules already owned by a
  linked authoritative document, or prose that contradicts that document.
- Edits that degrade readability, natural phrasing, grammar, or narrative
  coherence in their surrounding paragraph or section (such as spliced clauses,
  choppy transitions, or awkward wording).

Reserve optional improvements strictly for genuinely equivalent
alternatives—such as a different heading or phrasing that is equally clear,
grammatical, and readable in context. Do not downgrade a concrete readability
regression or single-home duplication to an optional preference.
