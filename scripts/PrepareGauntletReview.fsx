open System
open System.ComponentModel
open System.Diagnostics
open System.IO
open System.Text
open System.Text.Json

type CommandSpec = {
    Executable: string
    Arguments: string list
    WorkingDirectory: string
    EnvironmentVariables: Map<string, string>
}

type Operation =
    | FindRepositoryRoot
    | FindGitDirectory
    | FindGitCommonDirectory
    | ListWorktrees
    | StatusSnapshot
    | ResolveCommit of reference: string
    | MergeBase of fixedPointSha: string * candidateSha: string
    | CommitList of mergeBaseSha: string * candidateSha: string
    | ReviewDiff of fixedPointSha: string * candidateSha: string
    | ChangedFiles of fixedPointSha: string * candidateSha: string
    | ResolutionDiff of previousReviewedSha: string * candidateSha: string

type Options = {
    FixedPoint: string
    CandidateSha: string
    OutputDirectory: string
    PreviousReviewedSha: string option
    StackParentSha: string option
}

type Invocation =
    | ShowHelp
    | RunSelfTest
    | Prepare of Options

type PacketError =
    | InvalidArguments of string
    | GitLaunchFailed of message: string
    | GitCommandFailed of arguments: string list * exitCode: int
    | InvalidReference of reference: string * message: string
    | InvalidCandidateSha of value: string
    | CandidateDoesNotMatchHead of expectedSha: string * actualSha: string
    | DirtyWorkingTree of snapshot: string
    | EmptyReviewScope
    | OutputDirectoryInsideRepository of path: string
    | OutputPathIsFile of path: string
    | OutputArtifactAlreadyExists of path: string
    | InvalidGitOutput of description: string

type CommitSummary = { Sha: string; Subject: string }

type PacketContents = {
    FixedPointReference: string
    FixedPointSha: string
    MergeBaseSha: string
    CandidateSha: string
    PreviousReviewedSha: string option
    StackParentSha: string option
    StatusSnapshot: string
    Commits: CommitSummary list
    ReviewDiff: string
    ChangedFiles: string list
    ResolutionDiff: string option
}

let commandFor workingDirectory operation =
    let orderFile = if OperatingSystem.IsWindows() then "NUL" else "/dev/null"

    let git arguments = {
        Executable = "git"
        Arguments =
            [
                "--no-pager"
                "--no-optional-locks"
                "-c"
                "core.fsmonitor=false"
                "-c"
                $"diff.orderFile={orderFile}"
                "-c"
                "diff.ignoreSubmodules=none"
                "-c"
                "diff.submodule=short"
                "-c"
                "diff.suppressBlankEmpty=false"
                "-c"
                "core.quotePath=true"
                "-c"
                "log.showSignature=false"
                "-c"
                "log.showNotes=false"
            ]
            @ arguments
        WorkingDirectory = workingDirectory
        EnvironmentVariables = Map [ ("GIT_NO_LAZY_FETCH", "1"); ("GIT_OPTIONAL_LOCKS", "0") ]
    }

    match operation with
    | FindRepositoryRoot -> git [ "rev-parse"; "--show-toplevel" ]
    | FindGitDirectory -> git [ "rev-parse"; "--path-format=absolute"; "--git-dir" ]
    | FindGitCommonDirectory -> git [ "rev-parse"; "--path-format=absolute"; "--git-common-dir" ]
    | ListWorktrees -> git [ "worktree"; "list"; "--porcelain"; "-z" ]
    | StatusSnapshot -> git [ "status"; "--porcelain=v1"; "--branch"; "--untracked-files=all" ]
    | ResolveCommit reference -> git [ "rev-parse"; "--verify"; "--end-of-options"; reference + "^{commit}" ]
    | MergeBase(fixedPointSha, candidateSha) -> git [ "merge-base"; fixedPointSha; candidateSha ]
    | CommitList(mergeBaseSha, candidateSha) ->
        git [
            "log"
            "--topo-order"
            "--reverse"
            "--no-notes"
            "--encoding=UTF-8"
            "--format=%H%x09%s"
            $"{mergeBaseSha}..{candidateSha}"
        ]
    | ReviewDiff(fixedPointSha, candidateSha) ->
        git [
            "diff"
            "--no-ext-diff"
            "--no-textconv"
            "--no-color"
            "--no-renames"
            "--diff-algorithm=myers"
            "--no-indent-heuristic"
            "--inter-hunk-context=0"
            "--unified=3"
            "--src-prefix=a/"
            "--dst-prefix=b/"
            "--full-index"
            "--binary"
            $"{fixedPointSha}...{candidateSha}"
        ]
    | ChangedFiles(fixedPointSha, candidateSha) ->
        git [
            "diff"
            "--name-only"
            "--no-renames"
            "-z"
            $"{fixedPointSha}...{candidateSha}"
        ]
    | ResolutionDiff(previousReviewedSha, candidateSha) ->
        git [
            "diff"
            "--no-ext-diff"
            "--no-textconv"
            "--no-color"
            "--no-renames"
            "--diff-algorithm=myers"
            "--no-indent-heuristic"
            "--inter-hunk-context=0"
            "--unified=3"
            "--src-prefix=a/"
            "--dst-prefix=b/"
            "--full-index"
            "--binary"
            previousReviewedSha
            candidateSha
        ]

let usage =
    String.concat Environment.NewLine [
        "Usage: dotnet fsi scripts/PrepareGauntletReview.fsx -- --fixed-point <ref> --candidate-sha <sha> --output-dir <path> [--previous-reviewed-sha <sha>] [--stack-parent-sha <sha>]"
        "Options:"
        "  --fixed-point <ref>                 Fixed point for the initial review diff"
        "  --candidate-sha <sha>               Expected commit SHA; HEAD must match"
        "  --output-dir <path>                 Packet directory outside the repository"
        "  --previous-reviewed-sha <sha>       Include the fix resolution diff"
        "  --stack-parent-sha <sha>             Record the stack parent commit"
        "  --self-test                          Run script self-tests"
        "  --help                              Show this help"
    ]

let parseArguments arguments =
    let rec parse remaining fixedPoint candidateSha outputDirectory previousReviewedSha stackParentSha =
        match remaining with
        | [] ->
            match fixedPoint, candidateSha, outputDirectory with
            | Some fixedPoint, Some candidateSha, Some outputDirectory ->
                Ok(
                    Prepare {
                        FixedPoint = fixedPoint
                        CandidateSha = candidateSha
                        OutputDirectory = outputDirectory
                        PreviousReviewedSha = previousReviewedSha
                        StackParentSha = stackParentSha
                    }
                )
            | None, _, _ -> Error "Option --fixed-point is required."
            | _, None, _ -> Error "Option --candidate-sha is required."
            | _, _, None -> Error "Option --output-dir is required."
        | "--help" :: tail ->
            if
                List.isEmpty tail
                && fixedPoint.IsNone
                && candidateSha.IsNone
                && outputDirectory.IsNone
                && previousReviewedSha.IsNone
                && stackParentSha.IsNone
            then
                Ok ShowHelp
            else
                Error "--help cannot be combined with other options."
        | "--self-test" :: tail ->
            if
                List.isEmpty tail
                && fixedPoint.IsNone
                && candidateSha.IsNone
                && outputDirectory.IsNone
                && previousReviewedSha.IsNone
                && stackParentSha.IsNone
            then
                Ok RunSelfTest
            else
                Error "--self-test cannot be combined with other options."
        | "--fixed-point" :: value :: tail when fixedPoint.IsNone && not (String.IsNullOrWhiteSpace value) ->
            parse tail (Some value) candidateSha outputDirectory previousReviewedSha stackParentSha
        | "--fixed-point" :: _ when fixedPoint.IsSome -> Error "Option --fixed-point may be used only once."
        | "--fixed-point" :: _ -> Error "Option --fixed-point requires a value."
        | "--candidate-sha" :: value :: tail when candidateSha.IsNone && not (String.IsNullOrWhiteSpace value) ->
            parse tail fixedPoint (Some value) outputDirectory previousReviewedSha stackParentSha
        | "--candidate-sha" :: _ when candidateSha.IsSome -> Error "Option --candidate-sha may be used only once."
        | "--candidate-sha" :: _ -> Error "Option --candidate-sha requires a value."
        | "--output-dir" :: value :: tail when outputDirectory.IsNone && not (String.IsNullOrWhiteSpace value) ->
            parse tail fixedPoint candidateSha (Some value) previousReviewedSha stackParentSha
        | "--output-dir" :: _ when outputDirectory.IsSome -> Error "Option --output-dir may be used only once."
        | "--output-dir" :: _ -> Error "Option --output-dir requires a value."
        | "--previous-reviewed-sha" :: value :: tail when
            previousReviewedSha.IsNone && not (String.IsNullOrWhiteSpace value)
            ->
            parse tail fixedPoint candidateSha outputDirectory (Some value) stackParentSha
        | "--previous-reviewed-sha" :: _ when previousReviewedSha.IsSome ->
            Error "Option --previous-reviewed-sha may be used only once."
        | "--previous-reviewed-sha" :: _ -> Error "Option --previous-reviewed-sha requires a value."
        | "--stack-parent-sha" :: value :: tail when stackParentSha.IsNone && not (String.IsNullOrWhiteSpace value) ->
            parse tail fixedPoint candidateSha outputDirectory previousReviewedSha (Some value)
        | "--stack-parent-sha" :: _ when stackParentSha.IsSome ->
            Error "Option --stack-parent-sha may be used only once."
        | "--stack-parent-sha" :: _ -> Error "Option --stack-parent-sha requires a value."
        | option :: _ -> Error $"Unknown option: {option}"

    parse arguments None None None None None

let formatError error =
    match error with
    | InvalidArguments message -> $"{message}{Environment.NewLine}{usage}"
    | GitLaunchFailed message -> $"Could not start Git: {message}"
    | GitCommandFailed(arguments, exitCode) ->
        let command = String.concat " " arguments
        $"Git command 'git {command}' exited with code {exitCode}."
    | InvalidReference(reference, message) -> $"Git reference '{reference}' could not be resolved: {message}"
    | InvalidCandidateSha value ->
        $"Candidate SHA must be a complete 40- or 64-character hexadecimal object ID; got '{value}'."
    | CandidateDoesNotMatchHead(expectedSha, actualSha) ->
        $"HEAD is {actualSha}, but the expected candidate SHA is {expectedSha}."
    | DirtyWorkingTree snapshot ->
        $"The working tree must be clean, including untracked files. Git status:{Environment.NewLine}{snapshot}"
    | EmptyReviewScope -> "The three-dot review diff contains no changed files."
    | OutputDirectoryInsideRepository path ->
        $"Packet output directory must be outside all repository worktrees and Git metadata directories: {path}"
    | OutputPathIsFile path -> $"Packet output path is a file, not a directory: {path}"
    | OutputArtifactAlreadyExists path -> $"Packet output already exists; choose a fresh directory: {path}"
    | InvalidGitOutput description -> $"Git returned invalid output while {description}."

let private isCommitSha (value: string) =
    (value.Length = 40 || value.Length = 64)
    && (value |> Seq.forall Char.IsAsciiHexDigit)

let private runCommand (command: CommandSpec) =
    let startInfo =
        ProcessStartInfo(
            command.Executable,
            WorkingDirectory = command.WorkingDirectory,
            UseShellExecute = false,
            RedirectStandardOutput = true,
            RedirectStandardError = false,
            StandardOutputEncoding = Encoding.UTF8
        )

    command.Arguments |> List.iter startInfo.ArgumentList.Add

    command.EnvironmentVariables
    |> Map.iter (fun name value -> startInfo.Environment[name] <- value)

    try
        use childProcess = new Process()
        childProcess.StartInfo <- startInfo

        if not (childProcess.Start()) then
            Error(GitLaunchFailed "Process.Start returned false.")
        else
            let output = childProcess.StandardOutput.ReadToEnd()
            childProcess.WaitForExit()

            if childProcess.ExitCode = 0 then
                Ok output
            else
                Error(GitCommandFailed(command.Arguments, childProcess.ExitCode))
    with :? Win32Exception as error ->
        Error(GitLaunchFailed error.Message)

let private runGit workingDirectory operation =
    commandFor workingDirectory operation |> runCommand

let private resolveCommit workingDirectory reference =
    match runGit workingDirectory (ResolveCommit reference) with
    | Ok output ->
        let sha = output.Trim()

        if isCommitSha sha then
            Ok(sha.ToLowerInvariant())
        else
            Error(InvalidGitOutput $"resolving '{reference}'")
    | Error(GitCommandFailed(_, exitCode)) ->
        Error(InvalidReference(reference, $"Git exited with code {exitCode}; see its standard-error output."))
    | Error error -> Error error

let private resolveOptionalCommit workingDirectory reference =
    match reference with
    | None -> Ok None
    | Some reference -> resolveCommit workingDirectory reference |> Result.map Some

let private resolveExistingPath path =
    let fullPath = Path.GetFullPath path

    let rec resolve path =
        let path = Path.TrimEndingDirectorySeparator(Path.GetFullPath path)
        let pathRoot = Path.GetPathRoot path

        if path = pathRoot then
            path
        else
            let parent = Path.GetDirectoryName path
            let name = Path.GetFileName path
            let candidate = Path.Combine(resolve parent, name)

            if Directory.Exists candidate then
                match DirectoryInfo(candidate).ResolveLinkTarget true with
                | null -> candidate
                | target -> target.FullName |> resolve |> Path.TrimEndingDirectorySeparator
            elif File.Exists candidate then
                match FileInfo(candidate).ResolveLinkTarget true with
                | null -> candidate
                | target -> target.FullName |> resolve
            else
                candidate

    resolve fullPath

let private parseGitPath description (output: string) =
    let path = output.TrimEnd [| '\r'; '\n' |]

    if String.IsNullOrEmpty path then
        Error(InvalidGitOutput description)
    else
        Ok(path |> Path.GetFullPath |> resolveExistingPath)

let private isSameOrChildPath parent candidate =
    let relativePath = Path.GetRelativePath(parent, candidate)

    let comparison =
        if OperatingSystem.IsWindows() then
            StringComparison.OrdinalIgnoreCase
        else
            StringComparison.Ordinal

    relativePath = "."
    || (not (Path.IsPathRooted relativePath)
        && relativePath <> ".."
        && not (relativePath.StartsWith(".." + string Path.DirectorySeparatorChar, comparison))
        && not (relativePath.StartsWith(".." + string Path.AltDirectorySeparatorChar, comparison)))

let private outputDirectory protectedPaths outputDirectory =
    let outputPath = Path.GetFullPath(outputDirectory, Environment.CurrentDirectory)
    let actualOutputPath = resolveExistingPath outputPath

    if
        protectedPaths
        |> List.exists (fun path -> isSameOrChildPath path actualOutputPath)
    then
        Error(OutputDirectoryInsideRepository actualOutputPath)
    elif File.Exists outputPath then
        Error(OutputPathIsFile outputPath)
    else
        Ok outputPath

let private isDirtyStatus (status: string) =
    status.Split([| '\n' |], StringSplitOptions.RemoveEmptyEntries)
    |> Array.exists (fun line -> not (line.StartsWith("## ", StringComparison.Ordinal)))

let private parseCommits (output: string) =
    let parsed =
        output.Split([| '\n' |], StringSplitOptions.RemoveEmptyEntries)
        |> Array.toList
        |> List.map (fun line ->
            let line = line.TrimEnd '\r'
            let separator = line.IndexOf '\t'

            if separator < 0 then
                Error(InvalidGitOutput "reading the commit list")
            else
                let sha = line.Substring(0, separator)
                let subject = line.Substring(separator + 1)

                if isCommitSha sha then
                    Ok { Sha = sha.ToLowerInvariant(); Subject = subject }
                else
                    Error(InvalidGitOutput "reading the commit list"))

    List.foldBack
        (fun parsed state ->
            state
            |> Result.bind (fun commits -> parsed |> Result.map (fun commit -> commit :: commits)))
        parsed
        (Ok [])

let private parseChangedFiles (output: string) =
    output.Split([| '\000' |], StringSplitOptions.RemoveEmptyEntries)
    |> Array.toList

let private parseWorktreePaths (output: string) =
    let paths =
        output.Split([| '\000' |], StringSplitOptions.RemoveEmptyEntries)
        |> Array.choose (fun field ->
            if field.StartsWith("worktree ", StringComparison.Ordinal) then
                Some(field.Substring("worktree ".Length))
            else
                None)

    if paths.Length = 0 || (paths |> Array.exists String.IsNullOrWhiteSpace) then
        Error(InvalidGitOutput "reading repository worktree paths")
    else
        paths |> Array.toList |> Ok

let private runOutput (workingDirectory: string) (operation: Operation) = runGit workingDirectory operation

let private jsonString (value: string) = JsonSerializer.Serialize value

let private jsonArray (values: string list) =
    values
    |> List.map (fun value -> $"  {jsonString value}")
    |> String.concat ",\n"
    |> fun body -> $"[\n{body}\n]\n"

let private commitsJson (commits: CommitSummary list) =
    commits
    |> List.map (fun commit -> $"  {{ \"sha\": {jsonString commit.Sha}, \"subject\": {jsonString commit.Subject} }}")
    |> String.concat ",\n"
    |> fun body -> $"[\n{body}\n]\n"

let private optionalJsonString (value: string option) =
    match value with
    | None -> "null"
    | Some value -> jsonString value

let private metadataJson (packet: PacketContents) =
    let resolutionDiffPath =
        packet.ResolutionDiff |> Option.map (fun _ -> "resolution.diff")

    String.concat "\n" [
        "{"
        $"  \"fixedPointReference\": {jsonString packet.FixedPointReference},"
        $"  \"fixedPointSha\": {jsonString packet.FixedPointSha},"
        $"  \"mergeBaseSha\": {jsonString packet.MergeBaseSha},"
        $"  \"candidateSha\": {jsonString packet.CandidateSha},"
        $"  \"previousReviewedSha\": {optionalJsonString packet.PreviousReviewedSha},"
        $"  \"stackParentSha\": {optionalJsonString packet.StackParentSha},"
        "  \"statusSnapshot\": \"status.txt\","
        "  \"commits\": \"commits.json\","
        "  \"reviewDiff\": \"review.diff\","
        "  \"changedFiles\": \"changed-files.json\","
        $"  \"resolutionDiff\": {optionalJsonString resolutionDiffPath}"
        "}"
        ""
    ]

let private writeTextAtomically (outputDirectory: string) (fileName: string) (contents: string) =
    let outputPath = Path.Combine(outputDirectory, fileName)
    let temporaryPath = Path.Combine(outputDirectory, $".packet-{Guid.NewGuid():N}.tmp")
    let mutable temporaryFileCreated = false

    try
        let writeTemporaryFile () =
            use stream =
                new FileStream(temporaryPath, FileMode.CreateNew, FileAccess.Write, FileShare.None)

            temporaryFileCreated <- true
            use writer = new StreamWriter(stream, UTF8Encoding(false))
            writer.Write contents

        writeTemporaryFile ()
        File.Move(temporaryPath, outputPath)
    finally
        if temporaryFileCreated && File.Exists temporaryPath then
            File.Delete temporaryPath

let private writePacket (outputDirectory: string) (packet: PacketContents) =
    Directory.CreateDirectory outputDirectory |> ignore

    let artifacts =
        [
            "status.txt", packet.StatusSnapshot
            "commits.json", commitsJson packet.Commits
            "review.diff", packet.ReviewDiff
            "changed-files.json", jsonArray packet.ChangedFiles
        ]
        @ (packet.ResolutionDiff
           |> Option.map (fun diff -> [ ("resolution.diff", diff) ])
           |> Option.defaultValue [])

    let fileNames = "packet.json" :: (artifacts |> List.map fst)

    let existingArtifact =
        fileNames
        |> List.tryFind (fun name ->
            let path = Path.Combine(outputDirectory, name)
            File.Exists path || Directory.Exists path)

    match existingArtifact with
    | Some fileName -> Error(OutputArtifactAlreadyExists(Path.Combine(outputDirectory, fileName)))
    | None ->
        artifacts
        |> List.iter (fun (fileName, contents) -> writeTextAtomically outputDirectory fileName contents)

        writeTextAtomically outputDirectory "packet.json" (metadataJson packet)
        Ok()

let private ensureCleanStatus (repositoryRoot: string) =
    runOutput repositoryRoot StatusSnapshot
    |> Result.bind (fun status ->
        if isDirtyStatus status then
            Error(DirtyWorkingTree(status.TrimEnd()))
        else
            Ok status)

let private ensureHeadMatches (repositoryRoot: string) (candidateSha: string) =
    resolveCommit repositoryRoot "HEAD"
    |> Result.bind (fun headSha ->
        if String.Equals(candidateSha, headSha, StringComparison.OrdinalIgnoreCase) then
            Ok()
        else
            Error(CandidateDoesNotMatchHead(candidateSha, headSha)))

let private collectArtifacts
    (repositoryRoot: string)
    (options: Options)
    (fixedPointSha: string)
    (candidateSha: string)
    (previousReviewedSha: string option)
    (stackParentSha: string option)
    =
    runOutput repositoryRoot (MergeBase(fixedPointSha, candidateSha))
    |> Result.bind (fun mergeBaseOutput ->
        let mergeBaseSha = mergeBaseOutput.Trim()

        if not (isCommitSha mergeBaseSha) then
            Error(InvalidGitOutput "resolving the merge base")
        else
            runOutput repositoryRoot (ChangedFiles(fixedPointSha, candidateSha))
            |> Result.bind (fun changedFilesOutput ->
                let changedFiles = parseChangedFiles changedFilesOutput

                if List.isEmpty changedFiles then
                    Error EmptyReviewScope
                else
                    runOutput repositoryRoot (CommitList(mergeBaseSha, candidateSha))
                    |> Result.bind parseCommits
                    |> Result.bind (fun commits ->
                        runOutput repositoryRoot (ReviewDiff(fixedPointSha, candidateSha))
                        |> Result.bind (fun reviewDiff ->
                            let resolutionDiff =
                                match previousReviewedSha with
                                | None -> Ok None
                                | Some previousSha ->
                                    runOutput repositoryRoot (ResolutionDiff(previousSha, candidateSha))
                                    |> Result.map Some

                            resolutionDiff
                            |> Result.bind (fun resolutionDiff ->
                                ensureHeadMatches repositoryRoot candidateSha
                                |> Result.bind (fun () ->
                                    ensureCleanStatus repositoryRoot
                                    |> Result.map (fun finalStatusSnapshot -> {
                                        FixedPointReference = options.FixedPoint
                                        FixedPointSha = fixedPointSha
                                        MergeBaseSha = mergeBaseSha.ToLowerInvariant()
                                        CandidateSha = candidateSha
                                        PreviousReviewedSha = previousReviewedSha
                                        StackParentSha = stackParentSha
                                        StatusSnapshot = finalStatusSnapshot
                                        Commits = commits
                                        ReviewDiff = reviewDiff
                                        ChangedFiles = changedFiles
                                        ResolutionDiff = resolutionDiff
                                    })))))))

let private collectPacket (repositoryRoot: string) (options: Options) =
    ensureCleanStatus repositoryRoot
    |> Result.bind (fun _ ->
        if not (isCommitSha options.CandidateSha) then
            Error(InvalidCandidateSha options.CandidateSha)
        else
            resolveCommit repositoryRoot options.CandidateSha
            |> Result.bind (fun candidateSha ->
                ensureHeadMatches repositoryRoot candidateSha
                |> Result.bind (fun () ->
                    resolveCommit repositoryRoot options.FixedPoint
                    |> Result.bind (fun fixedPointSha ->
                        resolveOptionalCommit repositoryRoot options.PreviousReviewedSha
                        |> Result.bind (fun previousReviewedSha ->
                            resolveOptionalCommit repositoryRoot options.StackParentSha
                            |> Result.bind (fun stackParentSha ->
                                collectArtifacts
                                    repositoryRoot
                                    options
                                    fixedPointSha
                                    candidateSha
                                    previousReviewedSha
                                    stackParentSha))))))

let prepare (scriptDirectory: string) (options: Options) =
    runGit scriptDirectory FindRepositoryRoot
    |> Result.bind (fun rootOutput ->
        let repositoryRoot = rootOutput.Trim() |> Path.GetFullPath

        runGit repositoryRoot FindGitDirectory
        |> Result.bind (parseGitPath "reading the Git directory")
        |> Result.bind (fun gitDirectory ->
            runGit repositoryRoot FindGitCommonDirectory
            |> Result.bind (parseGitPath "reading the Git common directory")
            |> Result.bind (fun gitCommonDirectory ->
                runGit repositoryRoot ListWorktrees
                |> Result.bind parseWorktreePaths
                |> Result.bind (fun worktreePaths ->
                    let protectedPaths =
                        [ repositoryRoot; gitDirectory; gitCommonDirectory ]
                        @ (worktreePaths |> List.map (fun path -> Path.GetFullPath(path, repositoryRoot)))
                        |> List.map resolveExistingPath

                    outputDirectory protectedPaths options.OutputDirectory
                    |> Result.bind (fun outputPath ->
                        collectPacket repositoryRoot options
                        |> Result.bind (fun packet ->
                            writePacket outputPath packet |> Result.map (fun () -> outputPath)))))))

let formatUsageError message = formatError (InvalidArguments message)

module internal SelfTest =
    let private assertEqual name expected actual =
        if expected <> actual then
            failwith $"Self-test failed: {name}. Expected {expected}, got {actual}."

    let runSelfTest () =
        let root = Directory.GetParent(__SOURCE_DIRECTORY__).FullName
        let diffOrderFile = if OperatingSystem.IsWindows() then "NUL" else "/dev/null"

        let expectedGitCommand arguments : CommandSpec = {
            Executable = "git"
            Arguments =
                [
                    "--no-pager"
                    "--no-optional-locks"
                    "-c"
                    "core.fsmonitor=false"
                    "-c"
                    $"diff.orderFile={diffOrderFile}"
                    "-c"
                    "diff.ignoreSubmodules=none"
                    "-c"
                    "diff.submodule=short"
                    "-c"
                    "diff.suppressBlankEmpty=false"
                    "-c"
                    "core.quotePath=true"
                    "-c"
                    "log.showSignature=false"
                    "-c"
                    "log.showNotes=false"
                ]
                @ arguments
            WorkingDirectory = root
            EnvironmentVariables = Map [ ("GIT_NO_LAZY_FETCH", "1"); ("GIT_OPTIONAL_LOCKS", "0") ]
        }

        assertEqual
            "repository discovery runs Git from the script directory"
            (expectedGitCommand [ "rev-parse"; "--show-toplevel" ])
            (commandFor root FindRepositoryRoot)

        assertEqual
            "Git worktree metadata resolves to an absolute path"
            (expectedGitCommand [ "rev-parse"; "--path-format=absolute"; "--git-dir" ])
            (commandFor root FindGitDirectory)

        assertEqual
            "shared Git metadata resolves to an absolute path"
            (expectedGitCommand [ "rev-parse"; "--path-format=absolute"; "--git-common-dir" ])
            (commandFor root FindGitCommonDirectory)

        assertEqual
            "registered repository worktrees are listed as NUL-delimited records"
            (expectedGitCommand [ "worktree"; "list"; "--porcelain"; "-z" ])
            (commandFor root ListWorktrees)

        assertEqual
            "Git reference resolution uses structured, option-safe arguments"
            (expectedGitCommand [
                "rev-parse"
                "--verify"
                "--end-of-options"
                "refs/heads/review branch^{commit}"
            ])
            (commandFor root (ResolveCommit "refs/heads/review branch"))

        assertEqual
            "Git status includes untracked files without optional metadata writes"
            (expectedGitCommand [ "status"; "--porcelain=v1"; "--branch"; "--untracked-files=all" ])
            (commandFor root StatusSnapshot)

        assertEqual
            "merge-base lookup uses pinned commit IDs"
            (expectedGitCommand [ "merge-base"; "base-sha"; "candidate-sha" ])
            (commandFor root (MergeBase("base-sha", "candidate-sha")))

        assertEqual
            "commit list is deterministic and limited to the merge-base scope"
            (expectedGitCommand [
                "log"
                "--topo-order"
                "--reverse"
                "--no-notes"
                "--encoding=UTF-8"
                "--format=%H%x09%s"
                "merge-base-sha..candidate-sha"
            ])
            (commandFor root (CommitList("merge-base-sha", "candidate-sha")))

        assertEqual
            "review diff uses an explicit three-dot range and disables external diff helpers"
            (expectedGitCommand [
                "diff"
                "--no-ext-diff"
                "--no-textconv"
                "--no-color"
                "--no-renames"
                "--diff-algorithm=myers"
                "--no-indent-heuristic"
                "--inter-hunk-context=0"
                "--unified=3"
                "--src-prefix=a/"
                "--dst-prefix=b/"
                "--full-index"
                "--binary"
                "base-sha...candidate-sha"
            ])
            (commandFor root (ReviewDiff("base-sha", "candidate-sha")))

        assertEqual
            "changed-file manifest uses the same three-dot scope and NUL separators"
            (expectedGitCommand [ "diff"; "--name-only"; "--no-renames"; "-z"; "base-sha...candidate-sha" ])
            (commandFor root (ChangedFiles("base-sha", "candidate-sha")))

        assertEqual
            "fix resolution diff keeps each pinned revision as a separate argument"
            (expectedGitCommand [
                "diff"
                "--no-ext-diff"
                "--no-textconv"
                "--no-color"
                "--no-renames"
                "--diff-algorithm=myers"
                "--no-indent-heuristic"
                "--inter-hunk-context=0"
                "--unified=3"
                "--src-prefix=a/"
                "--dst-prefix=b/"
                "--full-index"
                "--binary"
                "previous-reviewed-sha"
                "candidate-sha"
            ])
            (commandFor root (ResolutionDiff("previous-reviewed-sha", "candidate-sha")))

        assertEqual
            "packet command requires a fixed point"
            (Error "Option --fixed-point is required.")
            (parseArguments [])

        assertEqual
            "packet command requires an expected candidate SHA"
            (Error "Option --candidate-sha is required.")
            (parseArguments [ "--fixed-point"; "main" ])

        assertEqual
            "packet command requires an external output directory"
            (Error "Option --output-dir is required.")
            (parseArguments [ "--fixed-point"; "main"; "--candidate-sha"; "candidate-sha" ])

        assertEqual
            "packet command keeps option values with spaces intact"
            (Ok(
                Prepare {
                    FixedPoint = "origin/main"
                    CandidateSha = "candidate-sha"
                    OutputDirectory = "C:\\review packets\\initial"
                    PreviousReviewedSha = Some "previous-reviewed-sha"
                    StackParentSha = Some "stack-parent-sha"
                }
            ))
            (parseArguments [
                "--fixed-point"
                "origin/main"
                "--candidate-sha"
                "candidate-sha"
                "--output-dir"
                "C:\\review packets\\initial"
                "--previous-reviewed-sha"
                "previous-reviewed-sha"
                "--stack-parent-sha"
                "stack-parent-sha"
            ])

        assertEqual
            "--self-test selects the standalone self-test mode"
            (Ok RunSelfTest)
            (parseArguments [ "--self-test" ])

        assertEqual
            "--self-test cannot be combined with another option"
            (Error "--self-test cannot be combined with other options.")
            (parseArguments [ "--self-test"; "--help" ])

        printfn "Self-test: passed."

let arguments = fsi.CommandLineArgs |> Array.skip 1 |> Array.toList

match parseArguments arguments with
| Error message ->
    eprintfn "%s" (formatUsageError message)
    exit 2
| Ok ShowHelp -> printfn "%s" usage
| Ok RunSelfTest -> SelfTest.runSelfTest ()
| Ok(Prepare options) ->
    match prepare __SOURCE_DIRECTORY__ options with
    | Ok outputPath -> printfn "Review packet written to %s" outputPath
    | Error error ->
        eprintfn "%s" (formatError error)
        exit 1
