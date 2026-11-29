# Nodary — Brand Identity & UI/UX Implementation Report v0.1

Working tree based on `641077a`. The branded build was verified on 29 November 2026 PHT on Windows 11 with Node.js 22.14.0, npm 11.21.1, Next.js 16.4.6 and Playwright 1.65.1. The final static build is `AYPC3pb-8eWB-TVTz55e9`. The lockfile SHA-256 matched the Phase 11 record and all 18 immutable baseline entries matched their manifest.

## Brand and interface

- Uses the supplied horizontal and symbol WebP lockups, including their dedicated dark-background versions. CSS reserves their original aspect ratios and switches to the compact symbol in narrow editor headers. Existing loading and empty states use the symbol decoratively. The header exposes one accessible Nodary image name. The package’s multi-size ICO replaces the default favicon, and static metadata links the Apple touch icon.
- Imports the package’s CSS token file directly. The application adds a few tokens for density, overlays and positioning. Library actions, panels, forms, dialog surfaces, focus rings, feedback and the canvas use the shared semantic palette. The light primary action uses Node Blue and interaction states use the darker teal. The dark theme uses the package’s bright teal with a dark foreground.
- Serves Inter and JetBrains Mono as local WOFF2 files with their SIL OFL notices. The editor uses compact controls and mono typography for zoom, shortcuts and technical values. Local system fonts cover characters outside the shipped Latin subsets. Diagram font metrics continue to use the rendering stack specified for the shared scene and export. [Font notices](../../../THIRD_PARTY_NOTICES.md#nodary-interface-fonts)
- Refines the existing library, including storage guidance, action hierarchy, loading, empty and sample states. The editor keeps the canvas central, with themed component tiles, the native properties inspector, selected controls and textual save feedback. Narrow layouts retain the existing panel drawers.

## Theme and data boundaries

The static document head resolves `nodary.appearance` before rendering application content. `data-appearance` holds the Light, Dark or System choice and `data-theme` holds the resolved theme. System mode subscribes to the browser media query. A native, labeled selector observes the preference, and same-origin tabs sync through the storage event. A tab can use its own chosen theme when preference storage is unavailable, while a reload then returns to System. The application uses CSS for theme rendering to avoid rebuilding the editor or sending a document mutation.

The canvas, grid, marquee, selection, handles and editor-only diagnostic paint use semantic tokens. The React Flow projection is transparent so the application’s canvas and grid remain visible in dark mode. Palette previews have a light backing in dark mode to keep registry graphics readable. Diagram schema v1 stores explicit visual styles, so styles of persisted and imported elements continue to come from the document. Connector labels and status callouts keep their shared scene paint. SVG and PNG exports use the existing scene and export code.

The supplied SVG traces are provisional. The application uses raster lockups and the supplied favicon artwork. The package also includes an example web manifest and illustrative preview with their own intended paths. The app has no existing PWA, about page, minimap or collapsed sidebar rail. It uses the actual existing navigation and states.

## Files

- Added `src/app/appearance.ts`, `src/workspace/appearance-control.tsx`, `src/workspace/brand-logo.tsx`, `public/fonts/`, `tests/e2e/appearance.spec.ts`, this report and the four browser captures.
- Updated `src/app/layout.tsx`, `src/app/globals.css`, `src/app/favicon.ico`, and `src/workspace/{workspace,library,editor,flow,component-graphic}.tsx`.
- Extended `tests/qualification/accessibility.spec.ts` to run the same acceptance assertions in light or dark and measure the appearance control. Updated `THIRD_PARTY_NOTICES.md`.
- The five supplied brand-package directories were already in the working tree. The app references selected assets in `public/01-logos/`, `public/02-icons/` and `public/03-design-tokens/`. The source package stays in place, so static export also copies its reference materials. No DGS schema, working register or prior phase evidence was edited.

## Verification

| Check | Result |
|---|---|
| Pre-change lint, typecheck, coverage and static build | Passed. Coverage ran 182 tests in 23 files. |
| Pre-change browser suite | 131 passed, 1 failed. The Chrome project reported `browser.newPage: Target crashed` while opening the independent Firefox viewer in the native template export workflow. The failure predates the UI changes. |
| First new coverage run | The nested count markup broke the integration test’s text query. The footer now renders a single text node and applies mono typography to the full count. |
| First Chrome appearance run | 3 passed, 1 failed. The history test initially used a Grid preference toggle to seed undo. It now commits a diagram label edit and checks both undo and redo against the rendered label. |
| First cross-browser appearance run | 8 passed, 4 failed with Chrome and Edge navigation timeouts. The final run uses a separate page for the pre-hydration assertion and a quiet static server. |
| First full branded browser run | 141 passed, 3 failed. Two offline registry checks found duplicate icon links. The implementation now uses Next's single ICO link, with a separate Apple touch link. The independent Firefox viewer also crashed again in the Chrome template export test. |
| Final lint, typecheck, coverage and static build | Passed. Coverage ran 182 tests in 23 files. |
| Final full Playwright run | 144 passed across Chromium 159.0.8154.6, Chrome 158.0.8127.38 and Edge 158.0.4370.45. The branded build passed the unchanged favicon request assertion and the independent Firefox 159.0 export check outside the workspace sandbox. |
| Existing IndexedDB data | Chrome opened the same origin after swapping the archived Phase 11 static build for the final branded build. A synthetic 10-node, 10-edge, 3-boundary diagram created and edited in the old build reopened with its label and URL preserved. Parsed editable backups matched, including the viewport, after switching to Dark. An earlier interception harness stalled during hydration, and a following check captured an old-build viewport while it was still settling. The completed check used a local static server and confirmed the old snapshot matched IndexedDB before replacing the build. |
| Accessibility | Axe-core 4.10.3 reported zero violations in 48 scans across both modes in Chromium, Chrome and Edge. The selector text and border measured 15.65:1 and 3.31:1 in light and 15.16:1 and 4.76:1 in dark. The runs checked visible focus, dialog open and return focus, native form names and accessibility-tree labels. Axe deferred some composed SVG and dialog contrast to manual review. |
| Browser zoom | Native 125% passed in Chrome and Edge. A separate Chrome dark-mode check at native 200% had DPR 2, an effective 720 CSS px width and a pinch scale of 1. The library and sample canvas controls stayed visible. |
| Frozen export comparisons and browser zoom | All five qualification cases passed on the final build. Chrome and Edge matched the frozen PNG controls pixel for pixel. Chromium differed by 0.0219% for the flowchart and 0.0033% for the architecture under the existing per-pixel tolerance. Both were below the existing 1% review threshold. Firefox 159.0 opened the detached exports. |
| Reference workload during theme switches | Chrome loaded 100 nodes and 150 connectors from the DGS-10 fixture and preserved the identities of all 250 projected DOM elements across four switches. The document continued to report that it was saved locally. This check measures editor continuity. |

## Acceptance results

| Area | Result |
|---|---|
| Supplied brand assets, metadata and shared tokens | Passed. Real browser routes loaded the branded artwork and the packaged favicon. Both themes were captured. |
| Appearance, preference storage and system updates | Passed. Native keyboard selection, explicit modes, system media changes, reloads, same-origin tabs, unavailable storage and pre-hydration paint were exercised in all three browser projects. |
| Editor continuity and compatibility | Passed. Selection, projection transform, undo and redo stayed available after a theme switch. The same document saved by the older build reopened in the branded build. |
| Authored styles, import and export | Passed. A legacy fixture imported and reopened with its authored stroke. The same committed graph produced byte-identical JSON, SVG and PNG files in light and dark within each browser. |
| Existing editor regressions and responsive layout | Passed. The full browser suite ran in three projects. The appearance control and editor controls were checked at 1920 × 1080, 1440 × 900, 1366 × 768 and 1280 × 720, plus 820 px tablet layouts and a compact 600 px header. |
| Accessibility | Automated and sampled checks passed. Live assistive-technology and remaining manual contrast checks are open. |
| Production build and original contracts | Passed. The static build succeeded and the immutable source and lockfile checks matched. |

Local technical verification passed. The final Playwright reports are stored in the workspace under `test-results/brand-e2e-final.json` and `test-results/brand-visual-zoom-final.json`.

## Browser captures

Chrome 158.0.8127.38, 1440 × 900 CSS px. The library uses an empty disposable profile. The editor displays the synthetic, read-only service architecture sample.

| View | Light | Dark |
|---|---|---|
| Diagram library | [Screenshot](BRAND-UI-library-light.png) | [Screenshot](BRAND-UI-library-dark.png) |
| Diagram editor | [Screenshot](BRAND-UI-editor-light.png) | [Screenshot](BRAND-UI-editor-dark.png) |

## Local review

Run `npm run build` and then `npm start`. Open the library at `http://127.0.0.1:4173/`, use the header’s Appearance selector, and open the sample diagram from the library. A profile with existing diagrams must use the same origin it used when saving them. The static production paths were also exercised directly via Playwright.

## Qualification limits

This evidence applies to the branded build. Automated and sampled browser checks cover the implemented interface changes. Full WCAG conformance, the Phase 11 human pilot and live assistive-technology verification remain open. Arbitrary authored paint can still have low contrast against a given canvas theme. The existing inspector contrast advisory remains available for text and fill combinations. Native rendering performance was exercised through interactive editor regression tests, and the full instrumented Phase 11 benchmark was outside this verification run.

Review both themes and the retained originals in the brand package before selecting a release candidate. Select and fingerprint that candidate before collecting new pilot and assistive-technology evidence.
