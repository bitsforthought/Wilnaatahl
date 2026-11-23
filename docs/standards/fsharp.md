# General F# standards

This guide describes the F# coding conventions used across Wilnaatahl's
production code, tests, and `.fsx` scripts, building on
[CODING_STANDARDS.md](../../CODING_STANDARDS.md). Wilnaatahl favours
functional-first, immutable F# over imperative style. For application code
compiled to the browser through Fable, see also
[F# production standards](fsharp-production.md); for tests, see
[shared testing](testing.md) and [F# testing](fsharp-testing.md); for scripts
under `scripts/`, see [infrastructure standards](infrastructure.md).

## Declarative, pure transformations

- **Think in declarative expressions, not step-by-step construction.** Building
  a result procedurally—unwrap, branch, mutate, append, assert inside a branch—is
  the common route to "C# with different syntax". Before a `match`/`if`/fold
  assembles a value or assertion piece by piece, consider whether the whole
  thing can be one expression built from, or compared against, a literal. Reach
  for `Result.map`, `Option.map`, `List.map`, and structural equality on whole
  values rather than manual unwrap-and-reassemble.
- **Separate pure and impure code.** Keep I/O (file reads, console output,
  `exit`) at the top level or in a thin shell. Functions called by the top level
  should be pure: no side effects, `exit`, or file I/O. Communicate expected
  errors through discriminated unions such as `Result<'T, Error>` rather than
  exceptions or early exits.
- **Prefer recursion and folds over `mutable`/`while`.** Try `List`/`Seq`/`Array`
  combinators (`fold`, `takeWhile`, `skipWhile`, `choose`) or tail recursion
  first. Mutation is occasionally justified for tight interop or measured hot
  loops, but should remain tightly localized rather than serving as a default
  accumulator.
  - ✅ Prefer: `let rec loop acc xs = match xs with [] -> List.rev acc | x :: rest -> loop (f x :: acc) rest`
  - ❌ Avoid: `let mutable acc = []` … `while i < xs.Length do acc <- acc @ [ f xs[i] ]; i <- i + 1`
- **Keep single-caller helpers with their caller.** A helper that serves only
  one consumer belongs in that consumer's module even when it operates on types
  from a dependency. Dependencies should expose reusable primitives such as
  lookups and queries.
- **Use concrete parameters where sufficient**, rather than unnecessary
  abstractions such as predicate callbacks.
- **Use plain F# when it works.** Reserve `emitJsExpr` for operations the F#
  standard library cannot express.

## Strong types and invariants

- **Use F# idioms rather than C# workarounds.** Prefer bare `_` discards over
  `_prefixed` names where allowed, tuple-style `TryRemove` returns over `&`
  out-params, and inferred record constructors over unnecessary module
  qualification:
  - ✅ Prefer: `let point = { X = 1.0; Y = 2.0 }` and `let found, value = dict.TryGetValue key`
  - ❌ Avoid: `let point = { Point.X = 1.0; Point.Y = 2.0 }` and `let mutable value = Unchecked.defaultof<_>; dict.TryGetValue(key, &value)`
- **Use smart constructors for invariant-bearing types.** If direct record
  construction permits invalid values—such as unsorted bounds, mutually
  exclusive cases, or validation rules—make the record `private` and construct
  through `Module.create`. Expose member properties so dot-notation reads still
  work.
- **Make illegal states unrepresentable; check remaining invariants once.** If a
  type must admit a value that is later rejected (such as a blank parsed
  scalar), use one shared predicate or active pattern rather than repeating the
  same guard.
  - ✅ Prefer: `let (|NonEmptyScalar|_|) = function Scalar(s, _) when s.Trim() <> "" -> Some(s.Trim()) | _ -> None`, then match `NonEmptyScalar v`.
  - ❌ Avoid: Copying `Scalar(s, _) when s.Trim() <> ""` into three functions.
- **Parse at the boundary into the strongest type.** Parse an ISO-8601 date into
  `DateOnly option`, or a fixed set of tags into a DU, once at import or decode
  time. Unparseable input becomes `None` with a warning at the boundary rather
  than raw strings re-parsed on every use.
  - ✅ Prefer: `NameDate: DateOnly option`, parsed once during import.
  - ❌ Avoid: `NameDate: string option`, re-parsed on every comparison.
- **Make parameters required.** Optional parameters are a C#-interop feature,
  not idiomatic F#. If type inference fails without an overload, annotate at the
  declaration rather than adding optional parameters or keeping unused
  overloads.
- **Annotate types only for disambiguation or inference failures.**
- **Keep static types instead of erasing to `obj`.** `obj`, `box`, `unbox`, and
  `:?>` turn off compiler checks: a wrong value becomes an
  `InvalidCastException` on the CLR or a Fable runtime error in the browser. Use
  `obj` only for genuine heterogeneity with no common supertype, confine it to
  the narrowest scope, and recover the concrete type at one clear boundary. To
  accept subtypes, use their base type or a flexible `#Base` parameter rather
  than erasing parameters or collection keys/values.
  - ✅ Prefer: `let stores = ConcurrentDictionary<IRelation, _>()` and `let get (r: #IRelation) = …`.
  - ❌ Avoid: `let stores = ConcurrentDictionary<obj, _>()` and `let get (r: obj) = …`.

## Collections and traversal

- **Use modern indexing:** `expr[i]` and `expr[i..j]`, not `expr.[i]` or
  `expr.[i..j]`. Neither Fantomas nor `fsharp-refactor` rewrites legacy dot
  indexing, so keep this convention by hand.
  - ✅ Prefer: `lines[0]`, `m.Groups[1].Value`, `lines[1..offset]`.
  - ❌ Avoid: `lines.[0]`, `m.Groups.[1].Value`, `lines.[1..offset]`.
- **Materialize only when needed.** `Seq.toArray`/`List.ofSeq` make sense for
  random access or multiple enumeration of a sorted sequence (which would
  otherwise re-sort). Avoid reflexive `seq → array → seq` round trips;
  materialize once where multiple enumeration actually occurs.
  - ✅ Prefer: `src |> Seq.filter p |> Seq.iter f` for a single walk.
  - ❌ Avoid: `let keys = src |> Seq.filter p |> List.ofSeq in for k in keys do f k`.
  - Check whether a collection already returns a snapshot before materializing
    to avoid concurrent mutation. For example, `ConcurrentDictionary.Keys`
    already returns a snapshot, so filtering `store.Keys` and calling
    `store.TryRemove` in the same `Seq.iter` is safe without an intermediate
    list.
- **Split a collection in one pass.** For matching and non-matching halves, use
  `List.partition`, a single `fold`, or `groupBy` rather than two separate
  `filter` or `choose` passes. For "first error, otherwise all successes" in a
  `Result`/`Choice` list, traverse once with a fold.
  - ✅ Prefer: `let kept, dropped = items |> List.partition predicate`.
  - ❌ Avoid: `items |> List.filter predicate` followed by `items |> List.filter (predicate >> not)`.
- **Use `List.foldBack` instead of `fold` followed by `List.rev`** when building
  a list in forward order. `List.foldBack` accumulates directly in order in one
  pass (note its argument order: `List.foldBack folder list state`).
  - ✅ Prefer: `List.foldBack folder items initialState`.
  - ❌ Avoid: `List.fold folder initialState items` followed by `List.rev`.
- **Parenthesize the tuple in a single-item list.** `[ a, b ]` (such as
  `Map [ "k", v ]`) triggers warning `FS3886` because a comma inside a list
  literal often indicates a mistaken semicolon. With two or more entries the
  ambiguity disappears.
  - ✅ Prefer: `Map [ ("k", v) ]`.
  - ❌ Avoid: `Map [ "k", v ]`.

## Pipe the subject

When a function's last argument is the value being operated on, pipe it in so
the call reads subject-verb-object. This applies both to standard library
functions and to project helpers (for example, `FamilyGraph` accessors take the
graph last). Skip symmetric operations such as `Set.union` and `Set.intersect`,
where neither argument is the subject.

- ✅ Prefer: `nameById |> Map.add n.Id (Name n.Text)`, `seenTexts |> Set.contains n.Text`.
- ✅ Prefer: `graph |> namesHeldBy (PersonId 0)`, `graph |> findPerson personId`.
- ❌ Avoid: `Map.add n.Id (Name n.Text) nameById`, `Set.contains n.Text seenTexts`.
- ❌ Avoid: `namesHeldBy (PersonId 0) graph`, `findPerson personId graph`.

Apply piping across the whole expression's data flow, not only top-level `let`
bindings:

- **Nested calls flow left to right:** use `subject |> f |> g` instead of
  `g (f subject)`.
  - ✅ Prefer: `expected |> List.map fst |> Set.ofList`.
  - ❌ Avoid: `Set.ofList (List.map fst expected)`.
- **Operator operands are expressions too:** pipe a subject on either side of
  `=`, `=!`, `<`, `@`, and other operators, even when it is an expected value.
  - ✅ Prefer: `actual =! (expected |> List.map snd)`.
  - ❌ Avoid: `actual =! List.map snd expected`.
- **Parenthesize a pipeline on the right of an operator:** `|>` and operators
  such as `=!`/`=` share precedence and are left-associative, so
  `a =! xs |> List.map f` parses as `(a =! xs) |> List.map f`. Write
  `a =! (xs |> List.map f)` rather than avoiding the pipe.
- **A pipeline on the left needs no parentheses:**
  `xs |> List.map f =! expected` already parses as `(xs |> List.map f) =! expected`.
  - ✅ Prefer: `world.Query(With Button) |> Seq.length =! 1`.
  - ❌ Avoid: `(world.Query(With Button) |> Seq.length) =! 1`.

## Names, declarations, and visibility

- **Spell names out:** `makeComparatorGraph`, not `mkComparatorGraph`; `child`,
  not `kid`; `wilpHead`, not `mWilp`. Hungarian prefixes (`m`, `p`) and terse
  abbreviations obscure meaning.
- **Name IDs after what they identify**, in lower camel case: `entityId`,
  `personId`, `coupleId`, `wilpId`, `nameId`—not `entityID`, `pid`, or `id2`.
- **Spell out record fields:** `Red`/`Green`/`Blue` and
  `Lightness`/`Chroma`/`Hue` rather than single-letter `R`/`G`/`B` or `L`/`C`/`H`.
- **Keep visibility tight.** Default new declarations needed by tests to
  assembly-scoped `internal` (Core's `InternalsVisibleTo` attributes expose
  internals to its test project). Promote a declaration to `public` only for a
  genuine cross-assembly boundary—such as Fable-generated TypeScript or another
  project referencing the assembly. Note that F# `private` is module-scoped, not
  assembly-scoped.
- **Put all `open` statements at the top of the file** so dependencies are
  visible together.
- **Use PascalCase file names** for F# source and scripts (for example,
  `CheckCoverage.fsx`, not kebab-case or camelCase).
- **Use source-assembly constructors for anonymous records across assemblies.**
  Identical anonymous records defined in different assemblies are distinct .NET
  types; helpers such as `Line3.pos` construct the source assembly's type for
  cross-assembly callers and tests.

## Errors and exception contracts

Use typed error results (`Result<'T, Error>`) for expected failures. Truly
impossible branches should fail loudly with `failwith` rather than silently
returning a default value. Preserve existing exception messages during
refactoring, since distinct messages help distinguish error ordering and
different failure paths. For testing exact exception messages and cross-backend
ECS message parity, see [F# testing](fsharp-testing.md#assertions).

## Build vs. buy

Before writing non-trivial parsing, serialization, data-format, algorithm, or
diff logic by hand, investigate whether an established library already solves
the problem cleanly.

- Check licence compatibility with AGPL-3.0 plus Wilnaatahl's non-commercial
  terms (MIT and Apache-2.0 are compatible), maintenance health, whether the
  package ships to the browser or is build-only, and maintainer diversity.
- Hand-roll only when no suitable library exists, a dependency would be
  disproportionate, or a runtime constraint rules it out—and note the reason in
  a short comment.
- Production dependencies must work under Fable (see
  [Fable compatibility](fsharp-production.md#fable-compatibility)); build
  scripts run on the .NET CLR and can reference pinned NuGet packages directly
  (see [infrastructure standards](infrastructure.md)).
- For example, `scripts/ValidateAgentDefinitions.fsx` uses **YamlDotNet** (MIT,
  build-only) rather than a custom YAML parser, avoiding subtle bugs around
  duplicate keys, comments, quoting, and nested mappings. By contrast, small
  project-specific checks (such as validating custom agent frontmatter schemas)
  have no off-the-shelf library and are reasonable to write directly once you
  have checked.

## Modern F#

Project code uses the `<LangVersion>` pinned in `Directory.Build.props`. Prefer
modern F# idioms, and verify unfamiliar syntax against the pinned version rather
than relying on memory:

- Check new language features with `dotnet fsi --langversion:<pinned>` or a real
  `dotnet build`, since plain `dotnet fsi` can default to a newer F# version
  than the project accepts. Scripts under `scripts/` run on the FSI default.
- If a syntax check fails unexpectedly, isolate it in a minimal reproduction
  before concluding the feature is unsupported. For example, F# 8 nested record
  copy-and-update (`{ r with Child.Value = x }`) is supported here, even though
  an early check failed only because a field name collided with a type name
  (`Inner.Value` parsed as static member access).
- When observed behaviour disagrees with documentation for F#, Fable, or Koota,
  inspect the library's source or issue tracker before classifying it as a bug.
- Use shorthand member lambdas (`_.Property`, `_.Member.Sub`) instead of
  `(fun x -> x.Property)`.
- For production idioms confirmed under Fable, see
  [Fable compatibility](fsharp-production.md#fable-compatibility).
