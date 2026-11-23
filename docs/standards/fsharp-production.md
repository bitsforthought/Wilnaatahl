# F# production standards

This guide adds conventions specific to Wilnaatahl's browser-compiled F# code
under `src/Wilnaatahl.Core/` and `src/Wilnaatahl.ECS/`, building on
[general F# standards](fsharp.md). It is intended for contributors writing or
reviewing application code; you do not need it when working solely on tests or
build scripts. For how F# fits into the overall application and ECS world, see
[Architecture](../architecture.md).

## Interop across the F# and TypeScript boundary

Production F# compiles to TypeScript through [Fable](https://fable.io/) and runs
in the browser rather than on the .NET CLR, so a passing .NET unit test alone
does not prove browser compatibility.

### Decorate discriminated unions exposed to TypeScript

An undecorated F# discriminated union emits a Fable `Union` class with numeric
tags and positional `fields` arrays. Checking `row.tag === 3` and casting
`row.fields[0] as string` in TypeScript is fragile and silently breaks if case
order changes. Decorate boundary DUs with the matching Fable attribute, guarded
by `#if FABLE_COMPILER` so .NET builds and tests keep a plain F# DU:

| DU shape                         | Attribute                           | Emitted TypeScript                           |
| -------------------------------- | ----------------------------------- | -------------------------------------------- |
| All cases nullary                | `[<StringEnum>]`                    | `type Pdeek = "laxGibuu" \| "laxSkiik" \| …` |
| Cases carry fields               | `[<TypeScriptTaggedUnion("kind")>]` | `\| { kind: "rawText", text: string }`       |
| Single-case wrapper over a value | `[<Erase>]`                         | Underlying type, without wrapper             |

- Name fields on tagged-union cases (for example, `RawText of text: string`) so
  TypeScript gets a descriptive property name instead of `Item`.
- TypeScript callers can then `switch` on the tag string with narrowed field
  access and compile-time exhaustiveness via a `never` check, with no casts.
- **Known Fable caveat:** `[<StringEnum>]` currently has a Fable bug in
  lambda-return position where the lambda is typed `string` while its container
  expects the union type (for example, `refTrait (fun () -> En)` emits
  TypeScript that fails `tsc`). When you hit this bug, leave the DU undecorated
  and add a brief comment explaining why.
- If a TypeScript consumer needs casts to unpack `_$union`/`tag`/`fields`, fix
  the Fable attribute on the F# type rather than adding casts in TypeScript.

## Hot-path callbacks

ECS query callbacks such as `updateEach` run every frame for every matching
entity. Reference named top-level functions rather than inline lambdas so the
closure is allocated once rather than on every frame. When updating Koota
traits, guard writes so subscribers are only notified when a value actually
changes (see [Derived state and Koota's `set` behaviour](../architecture.md#derived-state-and-kootas-set-behaviour)).

## Fable compatibility

Because `src/Wilnaatahl.Core/` compiles through Fable to TypeScript and browser
JavaScript, .NET-only libraries cannot be used in production code—any
production dependency must be Fable-compatible or implemented in
JavaScript/TypeScript and bound.

Fable can also lag behind the latest F# compiler version: a feature that passes
`dotnet build` may still fail `npm run build`. Verify unfamiliar syntax with
`npm run build` before relying on it (for example, triple-quoted interpolated
strings `$"""…"""` are not yet used in `src/`).

If you discover a modern F# idiom that Fable does not yet support, note it here
so other contributors avoid rediscovering the same limitation.
