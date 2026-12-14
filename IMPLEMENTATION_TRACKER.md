# Nodary implementation tracker

**Baseline:** 27 November 2026. This is a human-readable rollup. Machine authority: [DGS-09_Implementation_Task_Register_v0.1.json](docs/04-development/registers/DGS-09_Implementation_Task_Register_v0.1.json) and [DGS-10_Acceptance_Test_Register_v0.1.json](docs/04-development/registers/DGS-10_Acceptance_Test_Register_v0.1.json). Update status from actual evidence, not manual progress alone.

- Tasks completed: 50/56. Phases passed: 11/13.
- Mandatory scenarios passed: 204/205. UX-17 is blocked on human verification. All 13 conditional scenarios are documented as non-applicable.
- Spikes passed: 8/8. Release gates passed: 5/10.
- V0.1 internal connected-editor milestone achieved under owner-approved CR-05. V0.2 includes CR-06 typography, CR-07 per-line formatting and the editor usability pass. The earlier checksummed checkpoint predates these changes. Phase 11 qualification is blocked. [CR-06 revalidation](docs/04-development/evidence/V0.2-CR-06.md) · [Editor usability revalidation](docs/04-development/evidence/V0.2-editor-usability.md)

| Phase | Title | Tasks | Implementation | Gate |
|---|---|---:|---|---|
| 00 | Project initialization | 4 | Implemented in `2476348` | Owner accepted the local pass. Hosted CI unrun. |
| 01 | Technical prototypes and decision gates | 8 | Closed in `51fcac8` | Passed with owner-approved CR-01 |
| 02 | Core domain and command foundation | 5 | Closed in `e9f321c` | Owner accepted |
| 03 | Workspace and canvas | 5 | Closed in `43e22d3` | Owner accepted |
| 04 | Component library | 4 | Closed in `7622353` | Owner accepted |
| 05 | Connections and routing | 3 | Closed in `c694948` | Owner accepted |
| 06 | Properties and styling | 3 | Closed in `4f2d856` | Owner accepted |
| 07 | Grouping and boundaries | 4 | Closed in `a9de1eb` | Owner accepted |
| 08 | Commands and editing history integration | 3 | Closed in `44bfdb6` | Owner accepted |
| 09 | Persistence and recovery | 5 | Closed in `e0d9d7e` | Owner accepted the local pass |
| 10 | Import, export and templates | 5 | Closed in `6120d21` | Owner accepted the local pass |
| 11 | Testing and stabilization | 4 | Owner accepted executed Windows technical checks | Blocked on the human usability pilot and live screen-reader verification |
| 12 | Deployment and release | 3 | Not started | Not run |

## Task-level rollup

| Task | Title | Implementation | Verification | Evidence / commit |
|---|---|---|---|---|
| T-00-01 | Repository and specification baseline | Implemented | Pass, 20/20 initial artifacts matched | [Phase 00 evidence](docs/04-development/evidence/PHASE-00.md) |
| T-00-02 | Scaffold and dependency lock | Implemented | Pass, strict clean install and static build | [Phase 00 evidence](docs/04-development/evidence/PHASE-00.md) |
| T-00-03 | CI and test harness | Implemented | Pass locally, hosted workflow pending | [Phase 00 evidence](docs/04-development/evidence/PHASE-00.md) |
| T-00-04 | Static shell spike | Implemented | SP-01 pass, 9/9 browser tests | [Phase 00 evidence](docs/04-development/evidence/PHASE-00.md) |
| T-01-01 | Nested boundaries spike | Implemented | SP-02 pass in Chrome and Edge | [Phase 01 evidence](docs/04-development/evidence/PHASE-01.md) |
| T-01-02 | Connector spike | Implemented | SP-03 pass in Chrome and Edge | [Phase 01 evidence](docs/04-development/evidence/PHASE-01.md) |
| T-01-03 | Vector export spike | Implemented | SP-04 pass with independent Firefox inspection | [Phase 01 evidence](docs/04-development/evidence/PHASE-01.md) |
| T-01-04 | Persistence spike | Implemented | SP-05 pass with real IndexedDB | [Phase 01 evidence](docs/04-development/evidence/PHASE-01.md) |
| T-01-05 | History spike | Implemented | SP-06 pass, 50 mixed transactions | [Phase 01 evidence](docs/04-development/evidence/PHASE-01.md) |
| T-01-06 | Keyboard and accessibility spike | Implemented | SP-07 pass in Chrome and Edge | [Phase 01 evidence](docs/04-development/evidence/PHASE-01.md) |
| T-01-07 | Performance baseline spike | Implemented | SP-08 pass for baseline collection | [Phase 01 evidence](docs/04-development/evidence/PHASE-01.md) |
| T-01-08 | Architecture review and compatibility decisions | Implemented | Pass, CR-01 approved | [Phase 01 closure](docs/04-development/evidence/PHASE-01.md#owner-closure) |
| T-02-01 | Canonical contracts and runtime schema | Implemented | Pass, v1 and CR-01 parity | [Phase 02 evidence](docs/04-development/evidence/PHASE-02.md) |
| T-02-02 | Graph integrity and registry contract | Implemented | Pass, 29 definitions and four supplied fixtures | [Phase 02 evidence](docs/04-development/evidence/PHASE-02.md) |
| T-02-03 | Coordinate and containment primitives | Implemented | Pass, transform and atomic containment assertions | [Phase 02 evidence](docs/04-development/evidence/PHASE-02.md) |
| T-02-04 | Command dispatcher and history foundation | Implemented | Pass, atomic lifecycle and 50-step undo/redo | [Phase 02 evidence](docs/04-development/evidence/PHASE-02.md) |
| T-02-05 | Session and repository interfaces | Implemented | Pass, temporary repository integration | [Phase 02 evidence](docs/04-development/evidence/PHASE-02.md) |
| T-03-01 | Workspace routes and shell | Implemented | Pass, temporary workspace and static navigation | [Phase 03 evidence](docs/04-development/evidence/PHASE-03.md) |
| T-03-02 | React Flow projection adapter | Implemented | Pass, canonical IDs and parent-local projection | [Phase 03 evidence](docs/04-development/evidence/PHASE-03.md) |
| T-03-03 | Viewport navigation and grid | Implemented | Pass, real browser pan/zoom and viewport controls | [Phase 03 evidence](docs/04-development/evidence/PHASE-03.md) |
| T-03-04 | Selection and hit testing | Implemented | Pass, real browser selection and marquee | [Phase 03 evidence](docs/04-development/evidence/PHASE-03.md) |
| T-03-05 | Keyboard/focus controller and responsive shell | Implemented | Pass, keyboard scope and responsive drawers | [Phase 03 evidence](docs/04-development/evidence/PHASE-03.md) · [Popup revalidation](docs/04-development/evidence/V0.2-editor-usability.md#popup-polish-and-hidden-counts) |
| T-04-01 | Component registry and local assets | Implemented | Pass, 29 canonical defaults and 14 licensed local vectors | [Phase 04 evidence](docs/04-development/evidence/PHASE-04.md) |
| T-04-02 | Shared primitive geometry and scene | Implemented | Pass, exact primitives and 104 cardinal anchors | [Phase 04 evidence](docs/04-development/evidence/PHASE-04.md) |
| T-04-03 | Component library insertion | Implemented | Pass, offline keyboard insertion and verified native click/drag | [Phase 04 evidence](docs/04-development/evidence/PHASE-04.md) · [Component library follow-up](docs/04-development/evidence/V0.2-editor-usability.md#component-library-follow-up) · [Usage ranking](docs/04-development/evidence/V0.2-editor-usability.md#component-usage-ranking) |
| T-04-04 | Move and resize interactions | Implemented | Pass, previews, fixed sides, circle constraints and atomic history | [Phase 04 evidence](docs/04-development/evidence/PHASE-04.md) · [Alignment](docs/04-development/evidence/V0.2-editor-usability.md#drag-alignment-guides) · [Spacing](docs/04-development/evidence/V0.2-editor-usability.md#spacing-guides) · [Resize snapping](docs/04-development/evidence/V0.2-editor-usability.md#resize-snapping-to-guides) |
| T-05-01 | Edge creation and graph constraints | Implemented | Pass, pointer and keyboard connect with canonical validation | [Phase 05 evidence](docs/04-development/evidence/PHASE-05.md) |
| T-05-02 | Shared route and marker geometry | Implemented | Pass, 16 cardinal pairs, degeneracy, markers and labels | [Phase 05 evidence](docs/04-development/evidence/PHASE-05.md) |
| T-05-03 | Edge renderer and reconnection | Implemented | Pass, both endpoint controls, cancellation and live attachment | [Phase 05 evidence](docs/04-development/evidence/PHASE-05.md) |
| T-06-01 | Contextual properties and styles | Implemented | Pass, validated fields and mixed-value bulk transactions | [Phase 06 evidence](docs/04-development/evidence/PHASE-06.md) · [Inline property editing](docs/04-development/evidence/V0.2-editor-usability.md#inline-property-editing) · [Text alignment](docs/04-development/evidence/V0.2-editor-usability.md#text-alignment-buttons) · [Connector inspector](docs/04-development/evidence/V0.2-editor-usability.md#connector-inspector) |
| T-06-02 | Text layout and content fit | Implemented | Pass, measured Unicode and mixed-size layout, atomic growth and invalid-resize rejection | [Phase 06 evidence](docs/04-development/evidence/PHASE-06.md) · [Per-line formatting](docs/04-development/evidence/V0.2-editor-usability.md#per-line-label-typography) · [Font size](docs/04-development/evidence/V0.2-editor-usability.md#font-size-per-line) |
| T-06-03 | Architecture status and boundary title controls | Implemented | Pass, four statuses, title fitting and opacity | [Phase 06 evidence](docs/04-development/evidence/PHASE-06.md) |
| T-07-01 | Boundary scene and nesting | Implemented | Pass, nested rendering and live cross-boundary routing in Chrome and Edge | [Phase 07 evidence](docs/04-development/evidence/PHASE-07.md#task-results) |
| T-07-02 | Group and explicit reparent operations | Implemented | Pass, sibling grouping and explicit world-preserving membership | [Phase 07 evidence](docs/04-development/evidence/PHASE-07.md#task-results) |
| T-07-03 | Recursive expansion and resizing | Implemented | Pass, four-direction growth, title containment and invalid-shrink rejection | [Phase 07 evidence](docs/04-development/evidence/PHASE-07.md#task-results) |
| T-07-04 | Delete, ungroup and duplicate graph operations | Implemented | Pass, safe promotion, internal edge remapping and atomic undo/redo | [Phase 07 evidence](docs/04-development/evidence/PHASE-07.md#task-results) |
| T-08-01 | Full transaction integration | Implemented | Pass, validated graph-only history and unchanged metadata, view and base revision | [Phase 08 evidence](docs/04-development/evidence/PHASE-08.md#task-results) |
| T-08-02 | Keyboard actions and history capacity | Implemented | Pass, keyboard and toolbar actions, 50 undos and 50 redos | [Phase 08 evidence](docs/04-development/evidence/PHASE-08.md#task-results) |
| T-08-03 | End-to-end editor regression | Implemented | Pass, flowchart and nested architecture regression in Chrome, Edge and Chromium | [Phase 08 evidence](docs/04-development/evidence/PHASE-08.md#task-results) |
| T-09-01 | Dexie repository and lifecycle | Implemented | Pass, durable library actions, independent copies, reload and atomic rollback | [Phase 09 evidence](docs/04-development/evidence/PHASE-09.md) |
| T-09-02 | Autosave coordinator | Implemented | Pass, deadline scheduling, immutable saves, latest-generation retry and durable undo/redo | [Phase 09 evidence](docs/04-development/evidence/PHASE-09.md) |
| T-09-03 | Cross-tab conflict and recovery | Implemented | Pass, one writer wins, no stale deletion or resurrection, guarded navigation | [Phase 09 evidence](docs/04-development/evidence/PHASE-09.md) · [Popup revalidation](docs/04-development/evidence/V0.2-editor-usability.md#popup-polish-and-hidden-counts) |
| T-09-04 | Viewport, upgrades and failure handling | Implemented | Pass, independent view writes and safe version and corruption handling | [Phase 09 evidence](docs/04-development/evidence/PHASE-09.md) |
| T-09-05 | Editable backup recovery integration | Implemented | Pass, real browser JSON download from the latest graph after save failure | [Phase 09 evidence](docs/04-development/evidence/PHASE-09.md#editable-backup-evidence) |
| T-10-01 | Bounded JSON import and portable export | Implemented | Pass, strict input checks, independent IDs, atomic import and native JSON round trips | [Phase 10 evidence](docs/04-development/evidence/PHASE-10.md) |
| T-10-02 | Starter templates and independence | Implemented | Pass, both exact fixtures validated, edited, independently instantiated and reopened | [Phase 10 evidence](docs/04-development/evidence/PHASE-10.md) |
| T-10-03 | Standalone SVG serializer | Implemented | Pass, full world scene, safe vector XML and independent Firefox rendering | [Phase 10 evidence](docs/04-development/evidence/PHASE-10.md) |
| T-10-04 | PNG renderer and preflight | Implemented | Pass, real 2× and 1× output, resource ceilings, cancellation and cleanup | [Phase 10 evidence](docs/04-development/evidence/PHASE-10.md) |
| T-10-05 | File dialogs, handoff and regression | Implemented | Pass, fresh capture, real browser downloads and 123-case full regression | [Phase 10 evidence](docs/04-development/evidence/PHASE-10.md) · [Template export recheck](docs/04-development/evidence/V0.2-editor-usability.md#template-export-follow-up) |
| T-11-01 | Consolidated mandatory traceability suite | Blocked | 218 cases audited. Human verification pending for UX-17. | [Scenario matrix](docs/04-development/evidence/PHASE-11-traceability.json) |
| T-11-02 | Security, accessibility and compatibility audit | Blocked | Executed local checks passed. Live Windows screen-reader spot check pending. | [Screen-reader checklist](docs/04-development/evidence/PHASE-11-screen-reader.md) |
| T-11-03 | Performance and visual fidelity | Implemented | PF-01–09 thresholds and independent Windows export fidelity passed | [Benchmark and fidelity evidence](docs/04-development/evidence/PHASE-11.md#reference-performance) |
| T-11-04 | Usability, defect triage and release candidate | Blocked | Checksummed candidate and pilot materials ready. Participant evidence pending. | [Overall qualification](docs/04-development/evidence/PHASE-11.md#overall-qualification) |
| T-12-01 | Production build and deployment approval | Not started | Not run | — |
| T-12-02 | Production smoke and rollback | Not started | Not run | — |
| T-12-03 | Release handover | Not started | Not run | — |

## Active blockers and review

CR-09 adds vertical text alignment, connector route adjustment, connector label styling and four General components to V0.2. The Phase 11 candidate requires requalification against the updated build. [Contract amendment](docs/CONSISTENCY_REVIEW.md#cr-09-text-alignment-connectors-and-shapes) · [CR-09 verification](docs/04-development/evidence/V0.2-CR-09.md)

CR-10 adds free line arrows and off-center outline attachments. [Contract amendment](docs/CONSISTENCY_REVIEW.md#cr-10-line-arrows-and-outline-attachments) · [CR-10 verification](docs/04-development/evidence/V0.2-CR-10.md)

CR-11 adds direct boundary attachments to connectors and line arrows. [Contract amendment](docs/CONSISTENCY_REVIEW.md#cr-11-boundary-connector-endpoints) · [CR-11 verification](docs/04-development/evidence/V0.2-CR-11.md)

CR-12 adds Shift axis snapping during arrow attachment. [Interaction amendment](docs/CONSISTENCY_REVIEW.md#cr-12-axis-snap-for-arrow-endpoints) · [CR-12 verification](docs/04-development/evidence/V0.2-CR-12.md)

The owner accepted the executed Windows qualification checks and accepted NOD-11-03 as an S3 residual risk after the nine focused and three original pointer-path runs passed. UX-17, NFR-01 and RG-09 await the representative pilot. NFR-05 and RG-04 await a live Windows screen-reader spot check. Additional operating-system font comparisons remain diagnostic and unverified. Hosted GitHub Actions for the checkpoint remains unrun. Phase 12 requires separate authorization. [Technical checkpoint](docs/04-development/evidence/PHASE-11.md#technical-checkpoint-review) · [Pilot materials](docs/04-development/evidence/PHASE-11-pilot.md)

## Updating this tracker
Use `not_started`, `in_progress`, `blocked`, `implemented` (or register's approved status vocabulary) and actual verification states separately; never mark completed solely because code exists. For a phase that has only partial verification, record specific tests pending later. Update machine registers first and reconcile this rollup at the phase gate. Keep evidence under `docs/04-development/evidence/` or an approved CI artifact reference, with timestamp, commit/build, command, environment, result and limitations. Do not mark mandatory skipped/unrun as passed. Record an explicit non-applicability decision for deferred optional tests only.

## Phase handover template
```text
Phase/task IDs:
Implemented / blocked / untouched:
Files changed:
Test commands and actual results (including unavailable):
Acceptance scenario IDs and evidence:
Decisions and deviations:
Gate outcome (pass / fail / pending):
Next recommended task (do not execute automatically):
Owner review / commit reference:
```
