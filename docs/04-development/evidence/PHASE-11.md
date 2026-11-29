# Phase 11 release qualification

28–29 November 2026 PHT. The owner accepted the V0.2 feature-complete MVP candidate and authorized qualification. Phase 12 requires separate approval.

## Phase 10 closure

The working tree was clean at the existing local commit `6120d21d7ec89d5ef0a5c126f8e4a9b71d219643`. The 46 committed paths reconcile to the 44-file Phase 10 inventory plus the history-test and CI-workflow corrections. The original 18 immutable artifacts, separately approved CR-01 schema, CR-05 milestone decision and dependency lock were verified. No duplicate closure commit was needed.

The registers agreed on 175 mandatory passes and 30 mandatory cases unrun. The closure review matched the 46 newly passed scenario assertions to their evidence, including all four supplied fixture round trips, empty JSON, both independently instantiated templates, native standalone exports and resource limits. All 49 historical and Phase 10 PNGs matched expected Git bytes and passed PNG chunk CRC validation. The 12 Phase 10 exports and screenshots matched Git, including the independent Firefox artifact. Flowchart output measured 1,712 × 1,364 pixels and architecture output 2,420 × 1,532 pixels. The prior Git commit reports a trailing blank line in `src/core/scene.ts`. Browser reliability and cross-platform typography remain open for qualification. [Phase 10 verification](PHASE-10.md)

The Phase 10 handoff includes the separately supplied failing Ubuntu log. No hosted Phase 11 workflow was run or used as a passing gate. Local runs are identified by build and browser.

## Security, privacy and license review

Node.js 22.14.0 and npm 11.21.1. A separate copy of the committed candidate was extracted and installed with `npm ci --no-audit --no-fund`. It installed 502 packages with the original lock. npm reported deprecations for whatwg-encoding 2.0.0 and ESLint 9.39.5. The follow-up `npm audit --json` exited zero with no advisories of any severity. The npm audit output was captured on 28 November 2026 PHT. The lock contains 608 package entries including optional packages for other platforms.

The package review compared installed versions and license fields with the lock and local license files. Fifty installed non-development entries have MIT, ISC, Apache-2.0, BSD-3-Clause, Apache-2.0 and LGPL-3.0-or-later, CC-BY-4.0 or 0BSD terms. The Windows native Sharp package is a build dependency for this artifact and its binary is absent from the static export. The development server's transitive `union` package omits the metadata field and includes MIT terms in its installed LICENSE. The shipped notice file incorporates the locked browser runtime terms, including Dexie's NOTICE, Next's vendored process and React terms, and the separately preserved Lucide/Feather attribution. [Dependency and asset notices](../../../THIRD_PARTY_NOTICES.md)

The synthetic privacy test intercepted creation, editing, reload, import, save and all three download formats. It distinguished app asset requests from document content, observed the canary only in the live editor and local files, and verified isolation between two local origins. Chromium made 32 allowed asset requests and Chrome and Edge each made 39. Each browser made four navigations and zero requests with bodies. The candidate security review also reruns bounded file and graph validation, escaped XML and SVG allowlists, failure recovery and raster limits. No private diagrams were used.

## Reference performance

Lenovo model 83DV, Intel Core i5-13450HX (10 cores, 16 logical processors), 8 GB nominal RAM with 8,283,611,136 bytes reported, 860,132 KiB available at the instrumented run, Intel UHD Graphics and NVIDIA RTX 4050 Laptop GPU. Windows 11 Home build 26200, AC connected, Balanced power profile, 1920 × 1080 display, about 35.9 GB free and Arial and Segoe UI installed. The benchmark used the unmodified 100-node, 150-edge fixture, clean Playwright browser contexts, 1440 × 900 CSS px, DPR 1 and no artificial throttling. Chrome 158.0.8127.38 and Edge 158.0.4370.45 ran one at a time in headless desktop browser channels using Playwright's standard automation flags. The instrumented static build ID was `2FQhtUmJmrTIXaRYdmooK`.

The driver records 20 independent cold editor pages and discards three warmups for commit, storage, import and export. Local User Timing entries identify command and Blob-generation boundaries. The synthetic harness measures completed document transactions using native IndexedDB events. Export timing excludes browser download handoff. SVG and PNG include shared scene preparation. JSON import sums parse and validated durable creation, leaving user confirmation time out. Frame samples use requestAnimationFrame during actual changing previews and preserve a separate Playwright trace. Ten three-second node drags, three runs each of group drag, resize and pan, and additional 25%/200% diagnostics were collected per browser. See the individual raw sequences and per-sequence median, p95 and maximum.

| Metric | Chrome median / p95 / max (ms) | Edge median / p95 / max (ms) | Required threshold |
|---|---:|---:|---|
| PF-01 cold editor | 404.8 / 458.1 / 485.9 | 352.9 / 369.3 / 375.1 | p95 ≤ 2,000 |
| PF-02 100% preview, highest sequence p95 and max | — / 13.8 / 48.6 | — / 7.3 / 90.4 | p95 ≤ 33.3 for each gesture |
| PF-03 command | 7.8 / 9.3 / 11.4 | 7.5 / 8.8 / 9.4 | p95 ≤ 100 |
| PF-04 IndexedDB write | 11.5 / 23.3 / 33.4 | 12.2 / 16.2 / 16.7 | p95 ≤ 500 |
| PF-05 foreground idle-writer dispatch | 770.2 / 774.9 / 785.1 | 764.8 / 773.6 / 774.6 | max ≤ 1,000 |
| PF-06 import | 80.0 / 105.7 / 135.6 | 69.4 / 93.0 / 96.3 | p95 ≤ 2,000 |
| PF-07 JSON Blob | 2.6 / 3.7 / 4.0 | 2.5 / 3.9 / 4.9 | p95 ≤ 500 |
| PF-08 SVG Blob | 8.8 / 11.6 / 15.4 | 9.0 / 14.2 / 14.2 | p95 ≤ 2,000 |
| PF-09 2× PNG Blob | 166.4 / 331.0 / 501.1 | 155.4 / 235.1 / 320.8 | p95 ≤ 5,000 |

Both browsers met the PF-01–09 thresholds under these conditions. The first reference PNG was 4,572 × 3,092 px, 991,313 encoded bytes, and 56,546,496 nominal RGBA bytes. The full memory footprint includes the decoder, renderer and other browser allocations. The first benchmark run timed eight metrics successfully before Playwright refused a duplicate trace session. The reported rerun completed both browsers. Edge recorded one 145.7 ms frame during the additional 200% pan diagnostic, surrounded by mostly 7 ms intervals. The required 100% pan, move, group and resize p95 targets passed. The initial heap numbers compared different history depths and were discarded for PF-10. The follow-up uses the same restored graph and empty history before and after the repeated cycles.

The controlled PF-10 heap run showed changes of −1,067,112 bytes in Chrome and −1,038,940 bytes in Edge over ten edit/export/reopen cycles with garbage collection at equivalent checkpoints. Those are retained JavaScript heap diagnostics. The five traced 200% pan follow-ups per browser recorded maximum intervals of 62.4 ms in Chrome and 90.4 ms in Edge. The single 145.7 ms interval did not recur and its cause is undetermined. The connected benchmark node's route changed during a drag and restored on cancellation. The benchmark test outputs include warmup-independent samples, raw frame intervals and per-run statistics. Local trace archives are under `test-results/phase11-perf-rerun/` and `test-results/phase11-perf-followup/`. [Raw benchmark samples](PHASE-11-benchmarks.json)

## Accessibility and compatibility

Axe 4.10.3 ran against eight states in each of Chromium 159.0.8154.6, Chrome 158.0.8127.38 and Edge 158.0.4370.45. The initial scans caught a serious import diagnostic list issue in all three browsers. The fix preserves a semantic list inside the live alert. The toolbar and inspector now expose valid named structures, and meaningful form boundaries use the darker control border. After the fix, all 24 scans reported zero automated violations. Axe left 264 contrast nodes for manual review because SVG backgrounds and dialog overlap prevented automatic color resolution. Computed color checks across the tested control and status states measured a minimum of 6.29:1 for text and 3.19:1 for tested non-text indicators. All 29 default component label palettes measured at least 14.49:1 against their default paint. Keyboard checks verified visible 2 px focus, dialog Escape and focus restoration, named connection options, local error announcements, and the connection dialog roles and names via the browser accessibility tree. The test environment supports the browser accessibility tree. A live Windows screen-reader session was unavailable in this run.

The first qualification suite passed 3/9. An accessibility assertion expected an abbreviated source point label, while the actual accessible name included the component. Firefox uses a different SVG root coordinate matrix, so the detached comparison now measures both actual CSS bounds in the same viewport coordinate space. The bundled Chromium headless shell did not apply the native profile zoom preference. Chrome and Edge both applied 125%, with a 1.25 DPR, 1,152 CSS px effective width and unscaled visual viewport. An initial Edge run completed those assertions before timing out during teardown. The corrected qualification suite passed 8/8 with no retries or skips. The native zoom procedure runs in the two supported desktop channels. Chromium retains the app, scanner and visual checks. [Browser and accessibility observations](PHASE-11-browser-checks.json) · [Chromium zoom preferences](https://chromium.googlesource.com/chromium/src/+/lkgr/chrome/browser/ui/zoom/chrome_zoom_level_prefs.cc)

## Independent export fidelity

The comparison uses the frozen Phase 10 user-accepted export files as the reference controls, with the same source JSON and native output dimensions. It flags a pixel when any normalized channel differs by more than 0.10, with manual review triggered above 1%. Across both fixtures, Chrome and Edge each differed by 0 pixels. Chromium differed by 512 pixels on the 1,712 × 1,364 flowchart (0.0219%) and 123 pixels on the 2,420 × 1,532 architecture (0.0033%). No comparison crossed the review threshold.

Chrome, Edge and Firefox 159.0 opened the actual local SVG and PNG files. The checks covered font rendering and text bounds, representative labels, status text, locally bundled vector paths, routing and clean native SVG structure. The all-component regression separately checks every registry type, normal and high DPR, 1× and 2×, and shared projection, with XML escaping and file preflight. A developer-driven run used the synthetic 10-component architecture document with nested boundaries and status text. The detached grayscale image derived from the actual downloaded PNG preserves distinct status words and readable connectors. This is technical workflow evidence. Additional operating-system font environments remain outside the measured Windows results. [Visual comparison data](PHASE-11-browser-checks.json) · [Grayscale export evidence](PHASE-11-architecture-grayscale.png)

## Consolidated acceptance

All 218 original scenarios are retained with the source assertion, requirement or task trace, current result, tests or verification method, environment, candidate fingerprint, evidence and defect IDs. The working registers agree on 204 mandatory passes, one blocked mandatory case and 13 explicit conditional deferrals. All 55 FR assertions directly attached to FR-01–15 passed. The usability portion of UX-17 remains held per the owner’s instruction, with the technical focus, contrast and connection evidence recorded separately. [Full scenario matrix](PHASE-11-traceability.json)

| Source | Mandatory passed | Mandatory blocked | Conditional deferred |
|---|---:|---:|---:|
| DGS-01 parent cases | 8 | 0 | 0 |
| DGS-02 feature cases | 55 | 0 | 11 |
| DGS-04 workspace and usability | 16 | 1 | 1 |
| DGS-05 model and integrity | 24 | 0 | 0 |
| DGS-06 registry and rendering | 26 | 0 | 0 |
| DGS-07 canvas and interaction | 35 | 0 | 1 |
| DGS-08 persistence and exports | 40 | 0 | 0 |

Phase 11 adds explicit checks for branching labels and durable cycles, stable endpoints after resize, creation revision and listing order, controlled invalid imports and origin isolation, style and status reloads, mixed categories, unchanged graph geometry during pan and zoom, parent-relative storage with world-space snap, compact panel insertion, actual overlapping low-zoom ports and their keyboard alternatives. The production command and session stack matched every checkpoint in the 50-commit, 50-undo and 50-redo reference history test.

| Requirement | Qualification evidence and result |
|---|---|
| NFR-01 | Pending human usability verification. UX technical regression and the pilot materials are ready. |
| NFR-02 | Reference performance passed PF-01–09 and the 50-transaction workload. PF-10 is measured diagnostic evidence. |
| NFR-03 | Durable save, reload, revision conflicts, storage failure, backup and upgrade tests passed in real browser profiles. Quota failures were injected. |
| NFR-04 | Local-only request capture, origin isolation, resource bounds, inert text, safe XML and dependency advisory review passed. |
| NFR-05 | Browser axe, measured contrast, keyboard alternatives, focus and accessibility tree checks passed. The DGS-10 §10 live Windows screen-reader spot check remains pending. |
| NFR-06 | Target Windows browser matrix passed. NOD-11-03 is an owner-accepted residual risk with observation and reopen criteria. |
| NFR-07 | Static routes, pinned dependencies, app-layer boundaries, canonical v1 and the local reproducible CI checks passed. |
| NFR-08 | Windows native SVG and raster cases passed the reference tolerance with independent viewing and no observed rendering omissions. |

## Candidate build and verification

V0.2 local qualification candidate, base commit `6120d21d7ec89d5ef0a5c126f8e4a9b71d219643`, normal static build ID `tpsAPblydJDdqVH0DyrBT`. The candidate source digest is `577b7916ac1d3c6886a99ef8db1c4324f15ec66c25c0d8c78c0ea443e32713ea` and the aggregate static export digest is `a4f8163e0fb737f23a5c25e4f69184842430e149b79b2462816def617d1e73cd`. The static manifest stores hashes of all 33 output files, including both route HTML files, all production inputs and the unchanged lockfile SHA-256 `f29cedf6325de5af3472a52e018bafd40503c8667602ed8640ec81dc2cc65a2e`. The normal build used `NEXT_TELEMETRY_DISABLED=1` and `NEXT_PUBLIC_NODARY_BENCHMARK=0`. Source and static inspection found application routes and assets, notices and framework output. The exported tree was checked for prototype routes, native binaries, source maps, evidence archives and synthetic telemetry markers. The benchmark call sites are inert in the normal build. [Candidate manifest](PHASE-11-candidate-files.json)

| Verification | Actual result |
|---|---|
| `npm ci --no-audit --no-fund` and `npm audit --json` | 502 packages installed in an isolated source copy, zero advisories. [Raw audit](PHASE-11-npm-audit.json) |
| `npm run lint`, `npm run typecheck`, `npm run build` | Passed. The normal production output has a static library, editor and not-found route. |
| `node .\node_modules\vitest\vitest.mjs run --coverage --maxWorkers=2` | 182/182 in 23 files. Core 97.40% lines, 88.98% branches, 100% functions. Whole source 73.08% lines, 61.31% branches, 71.57% functions. All required floors passed. |
| `node .\node_modules\vitest\vitest.mjs run --maxWorkers=2 --reporter=json` | 182/182. Exact test names are recorded in the traceability execution index. |
| Full Playwright run at `--workers=2` | Final 132/132 in 252.8 seconds, 44 per browser, zero retries and skips. The first completed run was 129/132. The three failures concerned the small-handle fixture, which compared one node’s two intentionally separated ports. |
| Focused Playwright at `--workers=2` | 6/6 across Chromium, Chrome and Edge. Two small nodes produced actual overlapping port targets. Inspector resize and named connection alternatives passed. Each status was explicitly assigned and verified after reload and duplication. |
| Qualification Playwright via `playwright.qualification.config.ts` | 8/8 for axe, detached export comparison and Chrome/Edge native zoom. |
| Performance harness and diagnostic rerun | Both target browser benchmark runs passed and four additional heap/routing/outlier follow-ups passed. |
| Edge reliability stress at `--workers=2 --repeat-each=3` | 9/9 for the affected connection, hierarchy and storage workflows. Earlier evidence remains open for disposition. |

The first full regression invocation was interrupted before its JSON report was written. The corrected full report is `test-results/phase11-e2e-corrected.json`. The completed full and targeted results are separate records. Playwright JSON reports and selected failure traces are preserved locally under `test-results/phase11-*`. Traceability copies the results and named tests without machine-specific absolute paths. Hosted Phase 11 CI remains unrun. [Artifact checksums](PHASE-11-artifacts-SHA256.json)

### Changed paths

| Area | Paths |
|---|---|
| Production accessibility and timings | `src/app/globals.css`, `src/application/{autosave,benchmark}.ts`, `src/workspace/{editor,export-dialog,import-dialog,properties,workspace}.tsx` |
| Static distribution | `public/THIRD-PARTY-LICENSES.txt`, `THIRD_PARTY_NOTICES.md`, removal of the five unused framework scaffold SVGs from `public/` |
| Standard regression | `tests/e2e/{components,connections,files,persistence,properties}.spec.ts`, `tests/integration/component-edits.test.ts` |
| Dedicated qualification harnesses | `playwright.qualification.config.ts`, `tests/qualification/{accessibility,browser-zoom,performance,visual}.spec.ts` |
| Evidence and tracking | Phase 11 report, traceability, benchmark, candidate, audit, browser and defect records, grayscale PNG, artifact hash list and pilot materials, working registers, tracker, decision register and changelog |

## Release gate assessment

| Gate | Result | Basis |
|---|---|---|
| RG-01 | Blocked | 204 mandatory passes. UX-17 human verification remains pending. |
| RG-02 | Pass | All 13 conditional scenarios explicitly deferred under the approved MVP scope. |
| RG-03 | Pass | All eight technical spikes retain their verified decisions and the candidate follows those boundaries. |
| RG-04 | Blocked | The candidate meets measured coverage and PF-01–09 thresholds. NFR-01 requires the representative pilot and NFR-05 requires the live Windows screen-reader spot check. |
| RG-05 | Pending closure | Technical FR-01–15 assertions passed. Approved CR-04 reserves final task closure for Phase 12. |
| RG-06 | Pass | No unresolved S1 or S2 candidate defect was found. The owner accepted the historical Edge stall as an S3 residual risk after the evidence review. |
| RG-07 | Pass | Target Chrome and Edge compatibility and files opened in an independent viewer passed. |
| RG-08 | Pass | Privacy, resource safety, advisories and distributed notices reviewed. |
| RG-09 | Blocked | No genuine representative pilot results. The 4/5 within 10 minutes unassisted requirement stays in force. |
| RG-10 | Pending closure | A checksummed local static candidate exists. Deployment approval, smoke and rollback are Phase 12 work under CR-04. |

## Overall qualification

| Task | Result |
|---|---|
| T-11-01 | Blocked on owner-requested human verification for UX-17. The 218-row audit and all other scenario evidence are complete. |
| T-11-02 | Tested security, licensing, automated accessibility and browser workflows passed locally. Blocked on the live Windows screen-reader spot check. |
| T-11-03 | Local technical pass for performance on the reference laptop and Windows independent export fidelity. |
| T-11-04 | Blocked on genuine user pilot evidence. The candidate, architecture workflow review and defect evidence are ready. |

The owner accepted the executed Windows technical verification after the final evidence audit. The Phase 11 release gate remains **blocked**. UX-17, NFR-01 and RG-09 still need genuine pilot evidence. NFR-05 and RG-04 also await the live Windows screen-reader spot check, so the pilot is not the sole mandatory predeployment blocker. [Pilot materials](PHASE-11-pilot.md) · [Screen-reader checklist](PHASE-11-screen-reader.md)

## Technical checkpoint review

On 29 November 2026 the audit started from the clean Phase 11 implementation commit `ee62179b50317d4ed4fc5711ef8e10d1c77f08d0`. The 41-file change set covers authorized stabilization, qualification tests, notices and evidence. The audit verified the recorded 204 mandatory passes and 13 conditional deferrals, benchmark thresholds and heap observations, zero reported npm advisories, all 24 clean axe scans, and the independent Firefox export results. It matched all 63 production inputs and 33 static output files, the lockfile, 18 immutable baseline sources, and 50 PNG chunk streams. It also verified the original evidence and trace hashes. The exact static output is preserved locally at `test-results/phase11-checkpoint/tpsAPblydJDdqVH0DyrBT.zip`, with every member verified against the static manifest. [Candidate files](PHASE-11-candidate-files.json) · [Archive and evidence checksums](PHASE-11-artifacts-SHA256.json)

NOD-11-03 satisfies the owner's conditional acceptance. The nine original focused cases passed, and the consolidated rerun passed all 44 cases each in Chrome and Edge. Three additional Edge runs restored pointer activation of the original affected Connect to… control in an isolated test copy, with the existing timeout and two workers. All three passed in 37.3 seconds. No associated data loss, graph corruption or security failure was observed. The S3 rating reflects the intermittent, recoverable interaction stall and available keyboard alternative. Root cause remains unconfirmed. Reopen on recurrence and reassess release eligibility. [Defect register](PHASE-11-defects.md)

DGS-02 NFR-06 and DGS-10 §10 define the mandatory desktop editing matrix as Chrome and Edge on Windows. NFR-08 and RG-07 require independent SVG/PNG verification, satisfied by the recorded Firefox results on Windows. Under the Phase 11 instructions, an additional operating system or font environment is a diagnostic comparison when available. Additional operating-system font environments remain unverified. This leaves cross-platform typography documented as a limitation without modifying the supported release matrix.

The supplied Ubuntu log reported 181/182 tests passing with a 5-second history-test timeout. A test-only 15-second timeout now covers that case's 50-commit workload and full undo and redo comparisons. The exact local `npm run test:coverage` command passed 182/182 in 15.19 seconds with the same coverage percentages. Lint and typecheck also passed. The production inputs and static candidate are byte-identical to the tested build. Hosted GitHub Actions for the checkpoint remains unrun. [Coverage disposition](PHASE-11-defects.md)

Owner actions are to complete the Windows Narrator or equivalent live session on the fingerprinted candidate and submit the checklist results, then supply the five anonymized, unassisted pilot sessions. Track any recurrence of the Edge stall in NOD-11-03. Final predeployment reconciliation precedes any separate authorization for Phase 12. [Screen-reader checklist](PHASE-11-screen-reader.md) · [Pilot instructions](PHASE-11-pilot.md)
