#load "BuildFramework.fsx"

open System
open System.ComponentModel
open System.IO
open System.Runtime.InteropServices
open System.Text.Json
open System.Text.RegularExpressions
open BuildFramework

module E2EContainer =
    open CommandLine
    open ProcessExecution

    type SnapshotMode =
        | Verify
        | Update

    type internal BrowserCommands = { Prepare: ProcessCommand list; Test: ProcessCommand }

    let imageReference =
        "mcr.microsoft.com/playwright:v1.66.1-noble@sha256:6e51ecafc37cbc4a35e851b5610767561f89e7f0de7d2e91032b74a24f854199"

    let private outputDirectoryName = ".e2e-output"
    let private containerOutputPath = $"/work/{outputDirectoryName}"

    let buildCommand root =
        nodeCommand root "node_modules/vite/bin/vite.js" [
            "build"
            "--mode"
            "e2e"
            "--outDir"
            "dist-e2e"
            "--emptyOutDir"
        ]

    let snapshotArguments mode =
        match mode with
        | Verify -> [ "--update-snapshots=none" ]
        | Update -> [ "--update-snapshots=all" ]

    let private dockerRunCommand root user mounts entrypoint commandArguments =
        let userArguments =
            match user with
            | None -> []
            | Some user -> [ "--user"; user; "--env"; "HOME=/tmp" ]

        let mountArguments = mounts |> List.collect (fun mount -> [ "--mount"; mount ])

        processCommand
            root
            "docker"
            ([ "run"; "--rm"; "--init"; "--ipc=host"; "--platform=linux/amd64" ]
             @ userArguments
             @ [ "--workdir"; "/work" ]
             @ mountArguments
             @ [ "--entrypoint"; entrypoint; imageReference ]
             @ commandArguments)

    let private outputMount volumeName =
        $"type=volume,source={volumeName},target={containerOutputPath},volume-nocopy"

    let internal containerCommands root dependencyVolume outputVolume mode user =
        let repositoryPath = Path.GetFullPath root

        let repositoryMount =
            match mode with
            | Verify -> $"type=bind,source={repositoryPath},target=/work,readonly"
            | Update -> $"type=bind,source={repositoryPath},target=/work"

        let dependencyMount =
            $"type=volume,source={dependencyVolume},target=/work/node_modules"

        let preparationCommand =
            dockerRunCommand root None [ repositoryMount; dependencyMount ]

        let copyPackageFilesCommand =
            preparationCommand "cp" [ "/work/package.json"; "/work/package-lock.json"; "/work/node_modules" ]

        let installCommand =
            preparationCommand "npm" [ "ci"; "--prefix"; "/work/node_modules" ]

        let copyDependenciesCommand =
            preparationCommand "cp" [ "-a"; "/work/node_modules/node_modules/."; "/work/node_modules/" ]

        let removeInstallFilesCommand =
            preparationCommand "rm" [
                "-rf"
                "/work/node_modules/node_modules"
                "/work/node_modules/package.json"
                "/work/node_modules/package-lock.json"
            ]

        let prepareOutput =
            user
            |> Option.map (fun owner ->
                dockerRunCommand root None [ outputMount outputVolume ] "chown" [ owner; containerOutputPath ])
            |> Option.toList

        // Chromium must finish downloads on a Linux filesystem, not a host bind mount.
        let testCommand =
            dockerRunCommand
                root
                user
                [ repositoryMount; dependencyMount; outputMount outputVolume ]
                "node"
                ([ "node_modules/@playwright/test/cli.js"; "test" ] @ snapshotArguments mode)

        {
            Prepare =
                [
                    copyPackageFilesCommand
                    installCommand
                    copyDependenciesCommand
                    removeInstallFilesCommand
                ]
                @ prepareOutput
            Test = testCommand
        }

    let internal exportCommand root volumeName user stagingPath =
        dockerRunCommand
            root
            user
            [
                $"{outputMount volumeName},readonly"
                $"type=bind,source={stagingPath},target=/export"
            ]
            "cp"
            [ "-R"; $"{containerOutputPath}/."; "/export" ]

    let private volumeCreateCommand root volumeName =
        processCommand root "docker" [
            "volume"
            "create"
            "--label"
            "io.wilnaatahl.operation=playwright-e2e"
            volumeName
        ]

    let private volumeRemoveCommand root volumeName =
        processCommand root "docker" [ "volume"; "rm"; volumeName ]

    module private UnixUser =
        [<DllImport("libc", EntryPoint = "getuid")>]
        extern uint32 getuid()

        [<DllImport("libc", EntryPoint = "getgid")>]
        extern uint32 getgid()

        let current =
            if RuntimeInformation.IsOSPlatform(OSPlatform.Windows) then
                None
            else
                Some $"{getuid ()}:{getgid ()}"

    let rec internal missingDockerExecutable (error: exn) =
        match error with
        | :? Win32Exception as processError when processError.NativeErrorCode = 2 -> Some processError.NativeErrorCode
        | _ -> error.InnerException |> Option.ofObj |> Option.bind missingDockerExecutable

    let private finishAfter description action finish =
        try
            action ()
        with _ ->
            try
                finish ()
            with finishError ->
                eprintfn "%s: %s" description finishError.Message

            reraise ()

        finish ()

    let internal runWithVolume runCommand createCommand removeCommand runTests =
        runCommand createCommand
        finishAfter "Could not remove the temporary E2E volume" runTests (fun () -> runCommand removeCommand)

    let internal runBrowser runCommand commands export =
        commands.Prepare |> List.iter runCommand
        finishAfter "Could not export E2E diagnostics" (fun () -> runCommand commands.Test) export

    let internal runDockerCommandWith runCommand command =
        try
            runCommand command
        with error when missingDockerExecutable error |> Option.isSome ->
            failwith
                $"Could not start Docker. Install and start a Linux-container engine as described in README.md. {error.Message}"

    let private runDockerCommand = runDockerCommandWith runCommand

    let internal exportDiagnostics copyDiagnostics outputPath outputVolume =
        let stagingPath = Path.Combine(outputPath, $".export-{outputVolume}")
        Directory.CreateDirectory stagingPath |> ignore

        finishAfter
            "Could not remove staged E2E diagnostics"
            (fun () ->
                copyDiagnostics stagingPath

                for entry in Directory.EnumerateFileSystemEntries stagingPath do
                    let targetPath = Path.Combine(outputPath, Path.GetFileName entry)

                    if Directory.Exists entry then
                        if Directory.Exists targetPath then
                            Directory.Delete(targetPath, true)

                        Directory.Move(entry, targetPath)
                    else
                        File.Move(entry, targetPath, true))
            (fun () -> Directory.Delete(stagingPath, true))

    let run root mode =
        let bundlePath = Path.Combine(root, "dist-e2e")
        let outputPath = Path.GetFullPath(Path.Combine(root, outputDirectoryName))

        if not (Directory.Exists bundlePath) then
            failwith $"E2E application output was not found at '{bundlePath}'. Run the BuildE2E target first."

        Directory.CreateDirectory(outputPath) |> ignore

        let volumeName = "wilnaatahl-playwright-" + Guid.NewGuid().ToString("N")
        let outputVolume = $"{volumeName}-output"
        let user = UnixUser.current
        let commands = containerCommands root volumeName outputVolume mode user

        let copyDiagnostics stagingPath =
            exportCommand root outputVolume user stagingPath |> runDockerCommand

        let withVolume name =
            runWithVolume runDockerCommand (volumeCreateCommand root name) (volumeRemoveCommand root name)

        withVolume volumeName (fun () ->
            withVolume outputVolume (fun () ->
                runBrowser runDockerCommand commands (fun () ->
                    exportDiagnostics copyDiagnostics outputPath outputVolume)))

module internal E2EContainerSelfTest =
    open CommandLine
    open ProcessExecution
    open SelfTestAssertions
    open E2EContainer

    let private mountsAt target commands =
        let mountTarget = $",target={target}"

        commands.Prepare @ [ commands.Test ]
        |> List.collect (fun command ->
            command.Arguments
            |> List.filter (fun argument -> argument.EndsWith mountTarget || argument.Contains $"{mountTarget},"))

    let private verifyDiagnosticPublication () =
        let output = Directory.CreateTempSubdirectory("e2e-diagnostics-test-")
        let outputPath = output.FullName
        let reportDirectory = Path.Combine(outputPath, "test-results")
        let runStatus = Path.Combine(outputPath, "status.txt")
        let unrelatedFile = Path.Combine(outputPath, "keep.txt")

        try
            Directory.CreateDirectory reportDirectory |> ignore
            File.WriteAllText(Path.Combine(reportDirectory, "stale.txt"), "old failure")
            File.WriteAllText(runStatus, "old run")
            File.WriteAllText(unrelatedFile, "unrelated")

            let copyDiagnostics stagingPath =
                let stagedReport = Path.Combine(stagingPath, "test-results")
                Directory.CreateDirectory stagedReport |> ignore
                File.WriteAllText(Path.Combine(stagedReport, "current.txt"), "new report")
                File.WriteAllText(Path.Combine(stagingPath, "status.txt"), "new run")

            exportDiagnostics copyDiagnostics outputPath "test"

            assertEqual
                "export replaces prior diagnostics, keeps unrelated entries and removes staging"
                (set [ "test-results"; "status.txt"; "keep.txt" ], set [ "current.txt" ], "new run", "unrelated")
                (Directory.EnumerateFileSystemEntries outputPath
                 |> Seq.map Path.GetFileName
                 |> Set.ofSeq,
                 Directory.EnumerateFileSystemEntries reportDirectory
                 |> Seq.map Path.GetFileName
                 |> Set.ofSeq,
                 File.ReadAllText runStatus,
                 File.ReadAllText unrelatedFile)
        finally
            output.Delete true

    let runSelfTest root =
        let buildArguments = (buildCommand root).Arguments
        let outputDirectoryIndex = buildArguments |> List.tryFindIndex ((=) "--outDir")

        let outputDirectory =
            outputDirectoryIndex |> Option.map (fun index -> buildArguments[index + 1])

        assertEqual "E2E build targets its isolated output directory" (Some "dist-e2e") outputDirectory

        assertEqual "snapshot verification is read-only" [ "--update-snapshots=none" ] (snapshotArguments Verify)
        assertEqual "snapshot references update only explicitly" [ "--update-snapshots=all" ] (snapshotArguments Update)

        use packageLock =
            JsonDocument.Parse(File.ReadAllText(Path.Combine(root, "package-lock.json")))

        let lockedPlaywrightVersion =
            packageLock.RootElement
                .GetProperty("packages")
                .GetProperty("node_modules/@playwright/test")
                .GetProperty("version")
                .GetString()

        assertEqual
            "browser image matches the locked Playwright package and immutable digest"
            true
            (imageReference.StartsWith $"mcr.microsoft.com/playwright:v{lockedPlaywrightVersion}-"
             && Regex.IsMatch(imageReference, "@sha256:[0-9a-f]{64}$"))

        assertEqual
            "missing Docker CLI is recognized through the process runner wrapper"
            (Some 2)
            (missingDockerExecutable (Exception("Docker launch failed", Win32Exception(2))))

        assertEqual
            "other Docker launch failures are not classified as missing CLI"
            None
            (missingDockerExecutable (Exception "Docker failed"))

        let missingDockerGuidance =
            failureFrom (fun () ->
                runDockerCommandWith
                    (fun _ -> raise (Exception("Docker launch failed", Win32Exception(2))))
                    (processCommand root "docker" []))
            |> Option.map _.Message

        assertEqual
            "missing Docker reports the documented setup guidance"
            true
            (missingDockerGuidance
             |> Option.exists (fun message ->
                 message.StartsWith(
                     "Could not start Docker. Install and start a Linux-container engine as described in README.md."
                 )))

        let dockerFailureMessage = "Docker daemon rejected the command"

        let unexpectedDockerFailure =
            failureFrom (fun () ->
                runDockerCommandWith (fun _ -> failwith dockerFailureMessage) (processCommand root "docker" []))
            |> Option.map _.Message

        assertEqual
            "non-missing Docker failures propagate without translation"
            (Some dockerFailureMessage)
            unexpectedDockerFailure

        let verificationCommands =
            containerCommands root "wilnaatahl-e2e-test" "wilnaatahl-e2e-output" Verify (Some "1000:1000")

        let updateCommands =
            containerCommands root "wilnaatahl-e2e-test" "wilnaatahl-e2e-output" Update (Some "1000:1000")

        let verificationArguments = verificationCommands.Test.Arguments
        let updateArguments = updateCommands.Test.Arguments
        let installArguments = verificationCommands.Prepare[1].Arguments

        let repositoryMount =
            $"type=bind,source={Path.GetFullPath root},target=/work,readonly"

        let writableRepositoryMount =
            $"type=bind,source={Path.GetFullPath root},target=/work"

        assertEqual
            "all verification repository mounts are read-only"
            (List.replicate 5 repositoryMount)
            (mountsAt "/work" verificationCommands)

        assertEqual
            "all dependency mounts use the isolated node_modules volume"
            (List.replicate 5 "type=volume,source=wilnaatahl-e2e-test,target=/work/node_modules")
            (mountsAt "/work/node_modules" verificationCommands)

        assertEqual
            "Playwright writes diagnostics to Linux storage in both snapshot modes"
            [ "type=volume"; "type=volume" ]
            ([ verificationArguments; updateArguments ]
             |> List.collect (List.filter (fun argument -> argument.Contains ",target=/work/.e2e-output"))
             |> List.map (fun mount -> mount.Split(',')[0]))

        assertEqual
            "verification invokes npm ci before Playwright without updating snapshots"
            true
            (installArguments |> List.contains "ci"
             && verificationArguments |> List.contains "--update-snapshots=none")

        assertEqual
            "npm ci installs below the mounted dependency-volume root"
            [ "ci"; "--prefix"; "/work/node_modules" ]
            (installArguments |> List.skipWhile ((<>) "ci") |> List.take 3)

        assertEqual
            "Playwright runs as the host user so snapshot updates remain writable"
            true
            (verificationArguments
             |> List.windowed 2
             |> List.contains [ "--user"; "1000:1000" ])

        assertEqual
            "all explicit update repository mounts are writable and snapshots can update"
            (List.replicate 5 writableRepositoryMount, true)
            (mountsAt "/work" updateCommands, updateArguments |> List.contains "--update-snapshots=all")

        assertEqual
            "Playwright child failure remains a failed process result"
            (Error(ProcessFailure("docker", 17)))
            (runCheckedWith (fun _ -> 17) verificationCommands.Test)

        let createdVolume = processCommand root "docker" [ "volume"; "create"; "e2e-test" ]
        let removedVolume = processCommand root "docker" [ "volume"; "rm"; "e2e-test" ]

        let exportedDiagnostics =
            exportCommand root "e2e-test" (Some "1000:1000") (Path.Combine(root, "staged diagnostics"))

        let exerciseRun failingCommands =
            let executedCommands = ResizeArray<ProcessCommand>()

            let runCommand command =
                executedCommands.Add command

                failingCommands |> Map.tryFind command |> Option.iter failwith

            let failure =
                failureFrom (fun () ->
                    runWithVolume runCommand createdVolume removedVolume (fun () ->
                        runBrowser runCommand verificationCommands (fun () -> runCommand exportedDiagnostics)))

            List.ofSeq executedCommands, failure |> Option.map _.Message

        let expectedCommands =
            [ createdVolume ]
            @ verificationCommands.Prepare
            @ [ verificationCommands.Test; exportedDiagnostics; removedVolume ]

        let browserError = "browser test failed"
        let exportError = "diagnostic export failed"
        let volumeError = "volume removal failed"

        [
            "passed browser test", [], None
            "failed browser test", [ (verificationCommands.Test, browserError) ], Some browserError
            "failed diagnostic export", [ (exportedDiagnostics, exportError) ], Some exportError
            "failed browser test and export",
            [
                (verificationCommands.Test, browserError)
                (exportedDiagnostics, exportError)
            ],
            Some browserError
            "failed volume removal", [ (removedVolume, volumeError) ], Some volumeError
            "failed browser test and volume removal",
            [ (verificationCommands.Test, browserError); (removedVolume, volumeError) ],
            Some browserError
        ]
        |> List.iter (fun (scenario, failingCommands, expectedError) ->
            assertEqual
                $"{scenario} attempts export and cleanup, preserving the primary outcome"
                (expectedCommands, expectedError)
                (exerciseRun (Map.ofList failingCommands)))

        verifyDiagnosticPublication ()
