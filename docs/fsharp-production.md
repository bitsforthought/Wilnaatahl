# F# production standards

This reference applies to F# compiled for the application, in addition to
[general F#](fsharp.md). Test-only and CLR-script work does not need to load it.
Read [current architecture](architecture.md) before changing application systems
or boundaries; it owns language responsibilities, ECS state/trait ownership,
frame ordering, same-frame intents, and changed-value writes.

## Runtime and interop

The [application runtime](architecture.md#components-and-data-flow) determines
interop behaviour; passing a CLR test alone does not prove browser compatibility.

### Decorate DUs crossing the F#/TypeScript boundary

An undecorated DU emits a Fable `Union` class, `Foo_$union` alias, numeric `tag`s,
positional `fields`, and one factory per case. Reading `row.tag === 3` and
casting `row.fields[0] as string` in TypeScript is untyped, unreadable, and
silently wrong if case order changes. Choose the attribute fitting the DU,
guarded with `#if FABLE_COMPILER` so .NET builds and tests retain a plain DU.

| DU shape                         | Attribute                           | Emitted TypeScript                           |
| -------------------------------- | ----------------------------------- | -------------------------------------------- |
| All cases nullary                | `[<StringEnum>]`                    | `type Pdeek = "laxGibuu" \| "laxSkiik" \| …` |
| Cases carry fields               | `[<TypeScriptTaggedUnion("kind")>]` | `\| { kind: "rawText", text: string }`       |
| Single-case wrapper over a value | `[<Erase>]`                         | Underlying type, without wrapper             |

- Name tagged-union case fields, such as `RawText of text: string`; the field
  name becomes the TypeScript property, whereas an unnamed field emits `Item`.
- Consumers `switch` on the tag string for narrowed field access and compile-time
  exhaustiveness through a `never` guard, without casts.
- `[<StringEnum>]` has a Fable emission bug in lambda-return position: the
  lambda is typed `string` while its container is typed by the union. For
  example, `refTrait (fun () -> En)` emits TypeScript that fails `tsc`.
  When affected, leave the DU undecorated and explain why in a comment.
- A consumer casting out of `_$union`/`tag`/`fields` needs a fix on the F# type,
  not more casts in TypeScript.

## Hot-path callbacks

ECS/query callbacks such as `updateEach`, called per frame per entity, reference
named top-level functions rather than inline lambdas so the closure is allocated
once. Follow [changed-value writes](architecture.md#write-only-changed-trait-values)
for trait updates, including when multiple systems share the writer helper.

## Fable compatibility

Production F# under `src/Wilnaatahl.Core/` compiles through Fable to JavaScript.
A .NET-only library is unsuitable: a candidate must be Fable-compatible or
implemented in JavaScript/TypeScript and bound. Weigh that constraint in the
[build-vs-buy decision](fsharp.md#build-vs-buy).

Fable can lag the F# compiler. A feature passing `dotnet build` may fail
`npm run build`. The cheapest evidence is an existing use in `src/` with a green
Fable build; otherwise verify before relying on it.

Verified, preferred idioms:

- **Modern indexing:** `expr[i]`/`expr[i..j]`, as specified in
  [general collections guidance](fsharp.md#collections-and-traversal).
- **Interpolation:** ordinary `$"…{value}…"` is Fable-confirmed in `src/`.
  `$"""…"""` is not yet used there; verify with `npm run build` before adding it.
- **Shorthand member lambdas:** `_.Property`/`_.Member.Sub` are used in `src/`,
  including `Seq.map _.RenderedInWilp` in `ViewModel/Scene.fs` and
  `Seq.map _.Size.Y` in `ViewModel/LayoutUtils.fs`, confirming Fable support.

Keep this list living: add a one-line verification note when another modern
idiom is confirmed under Fable. General compiler-version checks remain in
[Modern F#](fsharp.md#modern-f).

## Shared language and presentation

The [localization boundary](architecture.md#localization-and-presentation-formatting)
owns the shared F# locale catalog, presentation-neutral view-model values, and
TypeScript date/number formatting. The [state derivation rule](architecture.md#derive-rather-than-mirror-state)
also applies across languages: F# authority is not a reason to mirror trivial
values already queryable by a TypeScript consumer.
