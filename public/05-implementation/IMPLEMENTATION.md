# Nodary website and editor integration

## Files to copy
Copy selected logo assets from `01-logos` and app icons from `02-icons` into `public/brand/` (or the equivalent static asset directory). Copy `03-design-tokens/nodary.tokens.css` to the app's styles directory and import it once globally. Use JSON or TypeScript only if programmatic access is needed. Do not import all asset variants into runtime bundles.

## Recommended usage
- Website header: `nodary-horizontal.webp` or PNG; dark header: `nodary-horizontal-on-dark.webp`. Use natural proportions and approximately 136–180 CSS px width. Keep the full lockup when there is room; symbol-only for narrow editor headers. Logo alt text: Nodary. Avoid duplicate alt text next to a visible brand label.
- Sidebar/editor: `nodary-symbol.png` or `nodary-symbol-on-dark.png`; start with a 28–32px icon. For icon-only actions, supply accessible labels and visible tooltips.
- Favicon: copy `favicon.ico`, `favicon.svg`, `apple-touch-icon.png`; register the paths in your application metadata. Use the ICO as fallback. Inspect at 16px; the small trace is provisional.
- PWA: `manifest.webmanifest` is an example, not an instruction to enable service workers. Adjust URLs, start_url and paths to your app. Copy the referenced 192 and 512 PNGs. Maskable variants have an opaque white background and central padding.
- Theme: set `data-theme="dark"` on the document root for dark mode. Default is light. Preserve existing user preferences and theme controller; avoid introducing a second source of truth. Use logo variant according to resolved theme.

```html
<link rel="icon" href="/brand/favicon.ico" sizes="any">
<link rel="icon" href="/brand/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/brand/apple-touch-icon.png">
<img src="/brand/nodary-horizontal.webp" width="160" alt="Nodary">
```

```css
@import "./nodary.tokens.css";
body { background: var(--nd-bg); color: var(--nd-text); font-family: var(--nd-font-sans); }
.button-primary { background: var(--nd-primary); color: var(--nd-primary-fg); min-height: var(--nd-control-height); border-radius: var(--nd-radius-md); }
.button-primary:hover { background: var(--nd-primary-hover); }
:focus-visible { outline: var(--nd-focus-width) solid var(--nd-focus); outline-offset: 3px; }
```

## Editor-specific rules
Use semantic UI tokens, not literal brand hex values, in functional components. Keep diagram authored colours independent of the UI theme: never silently recolour nodes, connectors, statuses or exported artwork. Canvas and editor chrome can use theme tokens for defaults and overlays. Selection outline and handles must be visible without relying on colour alone; use an outline, handles and focus affordances. Pair status colour with labels/icons. Use 2px default edges, 20px base grid only if consistent with existing configuration; preserve existing diagram units and routing. The 280px panel and 48px toolbar are proposed reference sizes, not mandatory changes. Support 200% zoom, keyboard navigation and reduced motion. Preserve existing accessibility roles and shortcuts.

## Quality gate
Verify desktop/mobile headers, light/dark themes, favicon at actual size, keyboard focus, contrast on actual composed backgrounds, diagram export fidelity, no layout shifts, no broken routes, and no regression in existing editor functionality. Run existing lint, typecheck, tests and build. Do not replace the current project data model or alter DGS scope as part of branding. The included static preview is illustrative and does not run the editor.
