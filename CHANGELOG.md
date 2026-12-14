# Changelog

## V0.2 editor update — 14 December 2026

- Added top, middle and bottom text alignment for component labels and boundary titles.
- Added draggable connector routes, keyboard route adjustment and a reset to automatic routing.
- Added horizontal and vertical connector labels, with controls for border, border color, fill and fill opacity.
- Added standalone block and double-headed arrows, a triangle and a hexagon to General. [CR-09](docs/CONSISTENCY_REVIEW.md#cr-09-text-alignment-connectors-and-shapes)
- Added thin one-way and two-way arrows with free, draggable endpoints. Connectors can attach away from the center handles. [CR-10](docs/CONSISTENCY_REVIEW.md#cr-10-line-arrows-and-outline-attachments)
- Simplified connector Properties with compact endpoint rows, grouped route controls, and collapsible label styling. [Connector inspector](docs/04-development/evidence/V0.2-editor-usability.md#connector-inspector)
- Enabled connectors and line arrows to attach to boundary frames, including off-center attachments. [CR-11](docs/CONSISTENCY_REVIEW.md#cr-11-boundary-connector-endpoints)
- Holding Shift while attaching an arrow snaps a near-horizontal or near-vertical connection without moving the components. [CR-12](docs/CONSISTENCY_REVIEW.md#cr-12-axis-snap-for-arrow-endpoints)

## Phase 11 qualification — 29 November 2026

- Preserved import error announcements and list semantics, improved named controls and strengthened form-control contrast.
- Verified the static candidate in Chrome, Edge and Chromium, and measured the reference workload and native export fidelity. The checkpoint preserves the tested build and records the owner's Edge residual-risk disposition. Phase 11 remains blocked on the human usability pilot and live Windows screen-reader spot check. [Phase 11 evidence](docs/04-development/evidence/PHASE-11.md)

## Phase 10 — 28 November 2026

- Added validated native JSON import with independent identities and add-only storage, and creation from the two original starter templates.
- Added full-scene standalone SVG and PNG export and editable JSON download. PNG defaults to 2× and offers explicit 1× where feasible. Exports use the current valid diagram without a storage read. [Phase 10 evidence](docs/04-development/evidence/PHASE-10.md)

## Phase 09 — 28 November 2026

- Added durable local documents, library actions, revision-checked autosave, and independent viewport and panel preferences.
- Added conflict and storage failure recovery, guarded navigation, and editable JSON backups from the current editor graph. [Phase 09 evidence](docs/04-development/evidence/PHASE-09.md)

## Phase 08 — 28 November 2026

- Added undo and redo controls and canvas shortcuts for validated graph-only history. Viewport, settings and repository revisions stay current when a graph is restored.
- Coalesced keyboard nudge repeats and verified cancellation, session isolation and 50 mixed history transactions in the reference workload. [Phase 08 evidence](docs/04-development/evidence/PHASE-08.md)

## Phase 07 — 28 November 2026

- Added explicit nested grouping and parent selection, measured recursive expansion, and world-preserving reparent and ungroup actions.
- Added hierarchy-aware deletion and duplication. Internal links remap to copied components, and links to outside components stay with the original graph. [Phase 07 evidence](docs/04-development/evidence/PHASE-07.md)

## Phase 06 — 27 November 2026

- Added contextual property editing and direct label drafts for nodes, edges, and boundaries, with shared-style edits for compatible selections.
- Added measured text layout, atomic content fitting, boundary title and opacity controls, and manual architecture statuses. [Phase 06 evidence](docs/04-development/evidence/PHASE-06.md)

## Phase 05 — 27 November 2026

- The owner approved CR-05 and recognized V0.1 as the internal connected-editor milestone. V0.2 mandatory requirements remain in force.

- Closed Phase 04 locally and restored the original screenshot bytes in Git.
- Added validated pointer and keyboard connection creation, endpoint reconnection, route selection and edge-only deletion.
- Added shared deterministic routing, arrowheads, stroke and label geometry, with live updates after moving or resizing components. [Phase 05 evidence](docs/04-development/evidence/PHASE-05.md)

## Phase 04 — 27 November 2026

- Closed Phase 03 at the existing local workspace commit after owner acceptance.
- Added the categorized 29-component palette, shared SVG geometry and 14 local architecture icons. Components can be inserted by button, keyboard or drag.
- Added validated move, nudge and resize gestures with preview, world-space snap, and one history entry per committed graph edit. [Phase 04 evidence](docs/04-development/evidence/PHASE-04.md)

## Phase 03 — 27 November 2026

- Closed Phase 02 by reviewing and accepting the existing domain foundation commit.
- Added the Nodary library, temporary blank diagrams, a responsive editor, and a controlled canonical projection.
- Added viewport navigation, independent grid and snap settings, selection, and scoped keyboard controls. Same-tab navigation retains the active temporary workspace. [Phase 03 evidence](docs/04-development/evidence/PHASE-03.md)

## Phase 02 — 27 November 2026

- Closed Phase 01 after owner approval of CR-01.
- Added strict portable v1 contracts and graph validation against the full DGS-06 registry. Tracked the approved CR-01 amendment in a separate v1 reference schema.
- Added pure coordinate and containment operations, atomic commands and 50-entry graph history, session coordination, and a temporary document repository.
- Verified all four supplied fixtures and the local static shell regression. [Phase 02 evidence](docs/04-development/evidence/PHASE-02.md)

## Unreleased — 27 November 2026
- Prepared Nodary development documentation starter pack, v0.1.
- Retained DGS-01–11 original Markdown and nine supporting JSON artifacts byte-for-byte.
- Added specification index, SHA-256 source manifest, focused consistency review, Codex instructions, tracker, decision register, initialization prompt and Phase 00–12 prompts.
- Recorded five review items CR-01–05 without editing original specifications or marking them resolved.
- Artifact-level schema, fixture, ID, dependency and register checks passed as documented. No application implementation or runtime testing performed.

Product V0.1 (internal working editor) and V0.2 (stable MVP) have not been built or released. Starter pack version is not a product release version.
