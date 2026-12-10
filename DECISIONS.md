# Nodary — Decision register

**Date:** 27 November 2026. Product owner indicated the planning series looks good and chose provisional name Nodary. That does not constitute approval of future features, unresolved engineering decisions, dependency versions, production deployment or spend. This register indexes decisions and review items; no changes to original DGS files.

| ID | Decision | State | Evidence / next action |
|---|---|---|---|
| ND-01 | Product/repository name Nodary / nodary | Provisional name confirmed; repo convention proposed | Owner conversation; trademark/domain not checked |
| ADR-01 | Client-side modular monolith | Baseline draft | DGS-03 |
| ADR-02 | Static Next.js shell/query route | Phase 09 durable workspace integrated | Preserve direct static entry pages and real link hrefs. Same-tab navigation resolves drafts and waits for pending content. Reopening loads the validated stored graph with fresh history. [Phase 09 evidence](docs/04-development/evidence/PHASE-09.md) |
| ADR-03 | Controlled React Flow adapter | Phase 05 connection editing integrated | Project canonical items parent-first. Canvas pointer capture and the endpoint dialog send validated edge commands. React Flow displays the derived stroke, markers and label. Its native mutations and keyboard operations stay disabled. |
| ADR-04 | Independent versioned canonical schema | Phase 02 core verified | Strict Zod v1 contracts and graph validation. CR-01 has a separately tracked v1 reference and executable parity checks. [Amended schema](docs/02-architecture/schemas/DGS-05_Portable_Diagram_Schema_v1_CR-01.json) |
| ADR-05 | Parent-relative explicit grouping | Phase 07 hierarchy implemented | Canonical commands group siblings, choose parents explicitly and preserve world coordinates. Containment expands bottom-up using measured ink and title geometry. Deletion promotes surviving descendants, and duplication remaps a single copy of each selected subtree and its internal edges. |
| ADR-06 | Zustand session, commands, bounded history | Phase 08 editor history integrated | The shared dispatcher stores up to 50 immutable graph snapshots and reuses unchanged collections. Undo and redo validate graph restoration using current metadata, reconcile selection, and publish through the existing session path. Viewport, metadata and repository revision stay independent. Canvas shortcuts and toolbar actions share the same path and cancel an active gesture before changing history. [Phase 08 evidence](docs/04-development/evidence/PHASE-08.md) |
| ADR-07 | Dexie snapshot revision checks | Phase 09 persistence integrated | Use `diagramming-system` v1. Compare revisions inside write and delete transactions, acknowledge only after commit, and coalesce newer generations separately. Persist viewport independently. Focus re-reads revisions, and conflict and failure recovery keep the current graph available for local JSON backup. [Phase 09 evidence](docs/04-development/evidence/PHASE-09.md) |
| ADR-08 | Shared scene, native SVG, PNG rasterization | Phase 10 file pipeline integrated | Straight and orthogonal routes derive from world anchors. Orthogonal candidates rank by endpoint interior crossings, length, bends and enumeration. Coincident straight anchors use orthogonal fallbacks while retaining the stored preference. The editor and SVG serializer consume the same pure scene, including marker, stroke and measured label bounds. PNG rasterizes that SVG at the explicit scale using browser-local resources. The tab holds one visual export lease through native settlement. [Phase 10 evidence](docs/04-development/evidence/PHASE-10.md) |
| ADR-09 | Bundled vector icons and controlled typography | Windows candidate meets visual tolerances | Retain the installed Arial/Liberation Sans/system fallback stack and explicit measured SVG line placements. Chrome, Edge and Firefox opened the native files. Chrome and Edge matched both frozen PNG references at the checked raster sizes. The SVG retains the Lucide notice. Additional operating-system font comparisons are diagnostic for the approved Windows matrix and remain unverified. [Phase 11 fidelity evidence](docs/04-development/evidence/PHASE-11.md#independent-export-fidelity) |
| ADR-10 | Optional ELK only | Deferred | FR-17, license review before use |
| ADR-11 | Static HTTPS, no mandatory telemetry | Baseline draft | Host selection/terms/header checks pending |
| ADR-12 | Version pins and reproducible CI | Windows candidate and lock verified | Node 22 LTS, npm 11.21.1, a clean locked install and current npm advisory review passed. Qualification timing uses a separately instrumented static build, with markers inactive in the normal candidate. Hosted Phase 11 CI remains unrun. [Phase 11 candidate verification](docs/04-development/evidence/PHASE-11.md#candidate-build-and-verification) |
| CR-01 | Canonical XML-compatible Unicode text | Approved by owner, 27 November 2026 | Reject U+FFFE and U+FFFF alongside existing restrictions in document titles, node labels, boundary titles and edge labels. Preserve valid supplementary Unicode, original rejected inputs and stored records. Report field and code point. Invalid edits leave graph and history intact. XML escaping remains mandatory. Retain portable version 1 and preserve baseline artifacts. [Phase 01 evidence](docs/04-development/evidence/PHASE-01.md#owner-closure) |
| CR-02 | UX-05 supplemental task mapping | Approved by owner, 27 November 2026 | Use DGS-10 `relatedTaskIds` for T-03-04, T-04-03 and T-04-04. T-11-01 owns final verification. |
| CR-03 | RG-09 cannot waive mandatory pilot gate | Approved by owner, 27 November 2026 | Keep the 4/5 within 10 minutes unassisted target. The owner confirmed participants and genuine pilot results are unavailable. T-11-04 remains blocked. [Pilot materials](docs/04-development/evidence/PHASE-11-pilot.md) |
| CR-04 | Phase 11 predeployment vs Phase 12 closure | Approved by owner, 27 November 2026 | Follow the DGS-10 §14 split. Close deployment, smoke and rollback evidence in Phase 12 after explicit deployment approval. |
| CR-05 | V0.1 working connected editor milestone | Approved by owner, 27 November 2026 | M2 demonstrates insertion, movement, resizing, connections and routing with supported default styles. Phase 06 retains full label and style controls. V0.1 is an internal development milestone. All V0.2 mandatory requirements and release gates remain in force. |
| CR-06 | Whole-label typography in V0.2 | Approved by owner, 10 December 2026 | Extend FR-05/07/08 styling to font family, bold and italic for node labels, boundary titles and connector labels. Apply to compatible selections through the existing inspector and verify layout, history, persistence and native exports. [Contract amendment](docs/CONSISTENCY_REVIEW.md#cr-06-whole-label-typography) |
| ND-02 | Retain full source filenames and initial hashes | Pack assembly decision | docs/BASELINE_MANIFEST.json |
| ND-03 | No app scaffold or dependencies in starter ZIP | Pack assembly decision | Phase 00 selects versions and initializes |

See docs/CONSISTENCY_REVIEW.md for exact proposed changes and references. Confirm assumptions during Phase 00 and record owner responses. A failed mandatory spike blocks dependent work; choose adaptation only with evidence, review and rerun.

## Decision entry template
```text
ID / date / status (proposed, accepted, rejected, superseded, deferred)
Decision and reason / alternatives considered / affected DGS, tasks, scenarios
Compatibility, migration, security and cost implications
Evidence / owner approval reference / implementation and revalidation plan
```

## Phase 11 owner review

On 29 November 2026 the owner accepted the executed Windows checks for build `tpsAPblydJDdqVH0DyrBT`. NOD-11-03 is an accepted S3 residual risk after the original nine focused runs and three additional Edge pointer-path runs passed. Observe it and reopen on recurrence. The cause remains unconfirmed. CR-03 and the Windows assistive-technology spot check remain required before release. [Technical checkpoint](docs/04-development/evidence/PHASE-11.md#technical-checkpoint-review)
