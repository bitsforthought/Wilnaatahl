# General F# standards

These conventions apply to **production, tests, and `.fsx` scripts** alongside
the [shared coding standards](../CODING_STANDARDS.md). F# is functional-first,
minimal, and avoids mutation; these are hard conventions, not optional tastes.
Production work additionally follows [F# production standards](fsharp-production.md).
Test work additionally follows [shared testing](testing.md) and
[F# testing](fsharp-testing.md), including its conditional references.
When changing build/CI/codegen scripts or package-command infrastructure, also
read [infrastructure coding standards](infrastructure.md).

## Declarative, pure transformations

- **Think in declarative expressions, not step-by-step construction.** Building
  a result procedurally—unwrap, branch, mutate, append, assert inside a branch—is
  the common route to "C# with different syntax". Before a `match`/`if`/fold
  assembles a value or assertion piece by piece, ask whether the whole thing can
  be one expression built from, or compared against, a literal. Reach for
  `Result.map`, `Option.map`, `List.map`, and structural equality on whole values
  rather than manual unwrap-and-reassemble.
- **Separate pure and impure code.** Keep I/O (file reads, console output, `exit`)
  at the top level or in a thin shell. Functions called by the top level should
  be pure: no side effects, `exit`, or file I/O. Communicate errors through DUs
  such as `Result<'T, Error>` rather than exceptions or early exits.
- **Prefer recursion and folds over `mutable`/`while`.** Try `List`/`Seq`/`Array`
  combinators (`fold`, `takeWhile`, `skipWhile`, `choose`) or tail recursion
  first. Mutation may be justified for tight interop or measured hot loops, but
  is rare and tightly localized, not the default accumulator.
  - ✅ `let rec loop acc xs = match xs with [] -> List.rev acc | x :: rest -> loop (f x :: acc) rest`
  - ❌ `let mutable acc = []` … `while i < xs.Length do acc <- acc @ [ f xs[i] ]; i <- i + 1`
- **Layer helpers with their consumer.** A function serving one specific caller,
  such as a layout comparator, belongs in the caller's module even when it
  operates on dependency types. Dependencies expose reusable primitives such
  as lookups and queries.
- **Use concrete parameters where sufficient**, rather than unnecessary
  abstractions such as predicate callbacks.
- **Use plain F# when it works.** Use `emitJsExpr` only when the F# standard
  library cannot express the operation.

## Strong types and invariants

- **Use F# idioms, not workarounds.** Prefer bare `_` discards over `_prefixed`
  names where allowed, tuple-style `TryRemove` returns over `&` out-params, and
  inferred record constructors over unnecessary qualification.
- **Use smart constructors for invariant-bearing types.** If direct record
  construction permits invalid values—canonical ordering, mutually exclusive
  cases, validation rules—make the record `private` and construct through
  `Module.create`. Expose member properties so dot-notation reads still work.
- **Make illegal states unrepresentable; check remaining invariants once.**
  If the type must admit a later-rejected value such as a blank parsed scalar,
  use one shared predicate or active pattern rather than repeated guards.
  - ✅ `let (|NonEmptyScalar|_|) = function Scalar(s, _) when s.Trim() <> "" -> Some(s.Trim()) | _ -> None`, then match `NonEmptyScalar v`.
  - ❌ Copying `Scalar(s, _) when s.Trim() <> ""` into three functions.
- **Parse at the boundary into the strongest type.** Parse an ISO-8601 date to
  `DateOnly option`, or a fixed set of tags to a DU, once at import/decode.
  Unparseable input becomes `None` with a warning there, not raw strings
  re-parsed at each use.
  - ✅ `NameDate: DateOnly option`, parsed in `Transform.fs`.
  - ❌ `NameDate: string option`, parsed in a comparator on every call.
- **Make parameters required.** Optional parameters are an OOP/C#-interop feature,
  not idiomatic F#. If inference fails without an overload, annotate at the
  declaration rather than adding optional parameters or keeping dead overloads.
- **Annotate only for disambiguation or inference failures.** If dead-code removal
  exposes such a failure, fix inference rather than preserving the unused code.
- **Keep static types instead of convenience erasure.** `obj`, `box`, `unbox`,
  and `:?>` switch off compiler checks: a wrong value becomes an
  `InvalidCastException` on the CLR or a Fable runtime throw in the browser.
  Use `obj` only for genuine heterogeneity with no common supertype, confine it
  to the narrowest scope, and recover the concrete type at one obvious boundary.
  To accept subtypes, use their base type or flexible `#Base` parameter rather
  than erasing parameters or collection keys/values to avoid caller `:>` syntax.
  "It works for every caller" is not a justification for erasure.
  - ✅ `let stores = ConcurrentDictionary<IRelation, _>()` and `let get (r: #IRelation) = …`.
  - ❌ `let stores = ConcurrentDictionary<obj, _>()` and `let get (r: obj) = …`.
  - Trace each downcast or `unbox` to deliberate, justified erasure, not convenience.

## Collections and traversal

- **Use modern indexing:** `expr[i]` and `expr[i..j]`, not `expr.[i]` or
  `expr.[i..j]`. Fantomas does not rewrite it and no standard F# analyzer flags
  it, so preserve the convention explicitly.
  - ✅ `lines[0]`, `m.Groups[1].Value`, `lines[1..offset]`.
  - ❌ `lines.[0]`, `m.Groups.[1].Value`, `lines.[1..offset]`.
- **Materialize only when needed.** `Seq.toArray`/`List.ofSeq` are appropriate
  for random access or multiple enumeration of a sorted sequence, which would
  otherwise re-sort. Avoid reflexive `seq → array → seq` round trips; materialize
  once where multiple enumeration actually occurs.
  - ❌ `let keys = src |> Seq.filter p |> List.ofSeq in for k in keys do f k`.
  - ✅ `src |> Seq.filter p |> Seq.iter f` for one walk.
  - Check whether the source is already a snapshot before materializing to
    avoid concurrent mutation. `ConcurrentDictionary.Keys` already returns a
    snapshot: filtering `store.Keys` and calling `store.TryRemove` in the same
    `Seq.iter` is safe without an intermediate list.
- **Split a collection in one pass.** For matching/non-matching halves use
  `List.partition`, one `fold`, or `groupBy`, not two `filter`/`choose` passes.
  For "first error, otherwise all successes" in a `Result`/`Choice` list,
  sequence/traverse once with a fold, not separate error and success `choose`s.
  - ✅ `let kept, dropped = items |> List.partition predicate`.
  - ❌ `items |> List.filter predicate` followed by `items |> List.filter (predicate >> not)`.
- **Use `List.foldBack` instead of `fold` then `List.rev`** when building a list
  in forward order. Two passes are unnecessary; `List.foldBack` accumulates in
  order directly, with argument order `List.foldBack folder list state`.
  - ✅ `List.foldBack folder items initialState`.
  - ❌ `List.fold folder initialState items` then `List.rev`.
- **Parenthesize the tuple in a single-item list.** `[ a, b ]`, such as
  `Map [ "k", v ]`, triggers `FS3886`: a comma in a list often means a mistaken
  semicolon. State intent explicitly; with two or more entries the ambiguity
  disappears.
  - ✅ `Map [ ("k", v) ]`.
  - ❌ `Map [ "k", v ]`.

## Pipe the subject

When a function's last argument is the thing being operated on, pipe it in so
the call reads subject-verb-object. This applies to the standard library and
our own functions: every `FamilyGraph` accessor takes the graph last. Skip only
symmetric operations such as `Set.union` and `Set.intersect`, where neither
argument is the subject.

- ✅ `nameById |> Map.add n.Id (Name n.Text)`, `seenTexts |> Set.contains n.Text`.
- ✅ `graph |> namesHeldBy (PersonId 0)`, `graph |> findPerson personId`.
- ❌ `Map.add n.Id (Name n.Text) nameById`, `Set.contains n.Text seenTexts`.
- ❌ `namesHeldBy (PersonId 0) graph`, `findPerson personId graph`.

This is the **whole expression's data flow**, not just top-level `let` calls:

- **Nested/inside-out application flows left to right.** Use
  `subject |> f |> g`, not `g (f subject)`, which buries the subject.
  - ✅ `expected |> List.map fst |> Set.ofList`.
  - ❌ `Set.ofList (List.map fst expected)`.
- **Operator operands are expressions too.** Pipe a subject on either side of
  `=`, `=!`, `<`, `@`, and other operators, even when it is an expected value.
  - ✅ `actual =! (expected |> List.map snd)`.
  - ❌ `actual =! List.map snd expected`.
- **Parenthesize a pipeline on the right.** `|>` and comparison/assertion
  operators such as `=!`/`=` share precedence and are left-associative:
  `a =! xs |> List.map f` parses as `(a =! xs) |> List.map f`, a type error.
  Use `a =! (xs |> List.map f)` rather than avoiding the pipe to save parentheses.
- **A pipeline on the left needs no parentheses.**
  `xs |> List.map f =! expected` already parses as `(xs |> List.map f) =! expected`.
  - ✅ `world.Query(With Button) |> Seq.length =! 1`.
  - ❌ `(world.Query(With Button) |> Seq.length) =! 1`.

## Names, declarations, and visibility

- **Spell things out:** `makeComparatorGraph`, not `mkComparatorGraph`; `child`,
  not `kid`; `wilpHead`, not `mWilp`. Hungarian prefixes `m`/`p` and abbreviation
  prefixes obscure roles for little saving.
- **Name IDs after what they identify**, in lower camel case: `entityId`,
  `personId`, `coupleId`, `wilpId`, `nameId`, not `entityID`, `pid`, or `id2`.
  Avoiding shadowing is not enough; inspect meaning, including tool-generated
  names.
- **Spell out record fields:** `Red/Green/Blue`, `Lightness/Chroma/Hue`, not
  ambiguous single-letter `R/G/B` or `L/C/H`.
- **Encapsulate tightly.** Default new test-visible declarations to assembly-scoped
  `internal`. Promote to public only for a genuine assembly boundary, such as
  Fable-generated TypeScript or a downstream project. Core's `InternalsVisibleTo`
  entries keep internal declarations test-visible. F# `private` is module-scoped,
  not assembly-scoped; use `internal` for "visible to tests, not other projects".
- **Put all `open` statements at the top**, making dependencies visible together.
- **Use PascalCase file names** for F# source and scripts, such as
  `CheckCoverage.fsx`, not kebab-case or camelCase.
- **Use source-assembly constructors for anonymous records across assemblies.**
  Identical anonymous records from different assemblies have different types;
  helpers such as `Line3.pos` create the source type for test assertions.

## Errors and exception contracts

Use typed error results for expected failures as described under
[pure transformations](#declarative-pure-transformations). A truly impossible
path must fail explicitly with `failwith`, not silently return a default.
Preserve existing exception messages through refactoring: distinct messages
can identify error ordering and paths that both throw.
[F# testing](fsharp-testing.md#assertions) owns exact-message assertions and
shared expected constants; [portable ECS](testing/portable-ecs.md) owns the
byte-identical cross-backend contract.

## Build vs buy

Before hand-rolling non-trivial parsing, serialization, data formats, algorithms,
or diffs, look for an established, well-maintained library and make the decision
explicitly. Discover useful dependencies early rather than after investing in a
fragile bespoke solution.

- Evaluate licence compatibility with AGPL-3.0 plus this repository's
  non-commercial terms (MIT/Apache are fine), maintenance health and recent
  releases, whether it ships or is build-only, and bus-factor.
- Hand-roll only when no suitable library exists, the dependency is
  disproportionate, or a hard runtime constraint precludes it; say why in a
  comment.
- Production candidates must satisfy [Fable compatibility](fsharp-production.md#fable-compatibility).
  For build-script runtime and package constraints, read
  [infrastructure language and structure](infrastructure.md#language-and-structure).
- Worked example: `ValidateAgentDefinitions.fsx` uses **YamlDotNet** (MIT,
  build-only), avoiding a hand-rolled YAML parser's duplicate-key, comment,
  quoting, and nested-mapping bugs.
- The modern-indexing rule and agent/skill frontmatter schema have no standard
  tool, so small bespoke checks are justified after looking, not by default.

## Modern F#

Use the explicit `<LangVersion>` pinned in `Directory.Build.props`; version
numbers belong in that manifest. Prefer current idioms over older ones, but
verify syntax rather than trusting recall.

- Confirm new features against the pin using `dotnet fsi --langversion:<pinned>`
  or an actual `dotnet build`. Plain `dotnet fsi` may default to a newer version
  and accept syntax the project rejects. Scripts under `scripts/` run on the
  FSI default, so a plain FSI check matches their runtime.
- A remembered feature may differ in syntax, need a newer version, or not exist.
  A failed check may also be faulty: reduce to a clean minimal reproduction
  before concluding. Nested copy-and-update `{ r with Child.Value = x }` is a
  real F# 8 feature that compiles here. An initial check failed because a field
  name collided with a type name: `Inner.Value` parsed as static member access,
  not a field path. The feature was fine; the check was wrong.
- When empirical results conflict with documentation about F#, Fable, or Koota,
  inspect source and issue trackers before classifying them as bugs or intended
  behaviour.
- Use shorthand member lambdas `_.Property`/`_.Member.Sub` instead of
  `(fun x -> x.Property)`.
- Production verification and the living list of Fable-confirmed idioms are in
  [Fable compatibility](fsharp-production.md#fable-compatibility). Add newly
  verified modern idioms there with a one-line evidence note for production;
  keep general-language additions here when they do not depend on Fable.

## Refactor precedence

If style feedback directly contradicts an enabled automatic **fsharp-refactor**
rewrite, the tool wins: retain its form instead of alternating reviewer edits
with automatic reversions. Compatible improvements, such as semantic names the
tool accepts, still apply. Escalate concrete correctness-regression evidence to
the requester rather than entering an edit loop or changing policy without
approval. Effective scope and approval procedure are in
[addressing refactor findings](../.agents/skills/fsharp-refactor-findings/SKILL.md);
permission to fix a finding is not permission to widen configured scope.
