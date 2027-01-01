#load "GauntletReviewPacket.fsx"

open GauntletReviewPacket

let arguments = fsi.CommandLineArgs |> Array.skip 1 |> Array.toList

match parseArguments arguments with
| Error message ->
    eprintfn "%s" (formatUsageError message)
    exit 2
| Ok ShowHelp -> printfn "%s" usage
| Ok(Prepare options) ->
    match prepare __SOURCE_DIRECTORY__ options with
    | Ok outputPath -> printfn "Review packet written to %s" outputPath
    | Error error ->
        eprintfn "%s" (formatError error)
        exit 1
