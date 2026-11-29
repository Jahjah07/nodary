# Nodary usability pilot

**Status:** Awaiting five representative participants. The release requirement is four successful sessions out of five, each completed unassisted within 10 minutes. Record the build and test conditions before collecting evidence. DGS-01 §11, DGS-10 §10 and approved CR-03 apply.

## Participant task card

> You are documenting a simple request review process for a colleague. Start from the empty Nodary diagram library. Make a flowchart with a start, a process step, a decision, and two different outcomes. Connect them so your colleague can follow the process. Give both branches from the decision clear labels that explain which outcome follows. Export a readable PNG or SVG the colleague could open on its own.

## Facilitator instructions

1. Recruit five representative people who have never been trained on Nodary. Assign codes P01–P05. Keep contact information outside the evidence.
2. Verify the candidate fingerprint and open the local app in a fresh disposable browser profile. Use a stable desktop Chrome or Edge, a supported layout, and a blank library in each profile. Record browser version, OS, viewport and build. Use synthetic examples only.
3. Show only the task card. Start timing when you present it. Observe without pointing to a control, suggesting commands, giving shortcuts, or confirming a next step. If help becomes necessary, record the time and assistance and mark the unassisted attempt unsuccessful. You can offer assistance after the attempt ends.
4. Stop the task timer when the participant completes the successful export or reaches ten minutes. Open the downloaded file. Check that it meets the criteria below. Record mistakes, repeated actions, hesitation, feedback and unanswered questions after the attempt. If an external incident invalidates the session, record the reason and run a replacement session under the same conditions.
5. Aggregate the results after five genuine sessions. Preserve the anonymized observations and, with permission, synthetic exports used to validate completion. If the threshold is missed, log the issues and repeat the pilot after fixes on the revised candidate.

## Completion and success criteria

- The file opens independently as PNG or SVG and its full content is readable.
- The diagram contains a start component, a process component, a decision component and two distinct outcomes.
- Connections form a path from start through process to decision. Two decision branches are visibly labeled and lead to the correct outcomes.
- The participant completed the workflow in at most 10:00 without facilitator assistance.

Mark the attempt unsuccessful if any criterion is unmet, the time exceeds 10:00 or facilitator assistance was needed. Record an external interruption separately so it can be reviewed before replacing the session.

| Participant | Build / browser / viewport | Elapsed (mm:ss) | Correct structure | Readable export | Assistance | Success | Observation reference |
|---|---|---|---|---|---|---|---|
| P01 | | | | | | | |
| P02 | | | | | | | |
| P03 | | | | | | | |
| P04 | | | | | | | |
| P05 | | | | | | | |

Aggregate result ____ / 5. Target met ____ . Facilitator date ____ .

## Observation and feedback template

| Participant | Elapsed time | Task step | Observed action or error | Recovery or assistance | Effect on completion |
|---|---|---|---|---|---|
| | | | | | |

- Ask which step was easiest and which was hardest.
- Ask where the participant expected to find a control they struggled to locate.
- Ask whether the exported file communicates the process clearly to a colleague.
- Record comments under the participant code, along with the related issue ID if applicable.

## Run the exact candidate locally

Use the static `out/` artifact identified by the [Phase 11 build record](PHASE-11.md). Verify its file checksums against the recorded manifest before serving it. From the repository root, use Node.js 22 LTS and npm 11.21.1. Run `npm ci` with the recorded lockfile if the local server dependency is unavailable, then run `npm start` to serve that exact artifact at `http://127.0.0.1:4173/`. In a fresh browser profile, open that URL, confirm the blank library, and keep the machine offline from remote services if appropriate. Keep the saved test artifacts in the disposable profile and synthetic evidence folder. A rebuilt artifact can have a different fingerprint. Record and qualify the new build before combining evidence from separate candidates.

The preserved local archive is `test-results/phase11-checkpoint/tpsAPblydJDdqVH0DyrBT.zip`. If the original `out/` is unavailable, verify the archive SHA-256 against the [artifact checksums](PHASE-11-artifacts-SHA256.json) before extracting it to a fresh directory. Use the extracted `out/` for the same file-by-file check. Serve that directory with `node .\node_modules\http-server\bin\http-server <verified-out-directory> -a 127.0.0.1 -p 4173 -c-1` from the repository root, substituting the quoted directory path.

```powershell
$candidate = Get-Content docs/04-development/evidence/PHASE-11-candidate-files.json -Raw | ConvertFrom-Json
$expected = $candidate.staticFiles.PSObject.Properties.Name | Sort-Object
$actual = Get-ChildItem -LiteralPath out -File -Recurse | ForEach-Object {
  [IO.Path]::GetRelativePath((Resolve-Path out).Path, $_.FullName).Replace('\', '/')
} | Sort-Object
if (Compare-Object $expected $actual) { throw "Candidate file set differs from the manifest" }
$candidate.staticFiles.PSObject.Properties | ForEach-Object {
  $digest = (Get-FileHash -Algorithm SHA256 -LiteralPath (Join-Path out $_.Name)).Hash.ToLowerInvariant()
  if ($digest -ne $_.Value) { throw "Candidate checksum mismatch for $($_.Name)" }
}
npm start
```
