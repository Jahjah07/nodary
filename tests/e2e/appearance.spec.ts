import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { appearanceKey } from "../../src/app/appearance";
import architecture from "../fixtures/schema/DGS-05_Example_Architecture_v1.json";

const appearance = (page: Page) => page.getByRole("combobox", { name: "Appearance", exact: true });
const theme = (page: Page) => page.locator("html");
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

test("DGS-04 UX-17 keeps dialog actions clear and reachable in light and dark modes", async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  const dialog = (name: string) => page.getByRole("dialog", { name, exact: true });
  async function opened(name: string, action: string) {
    const popup = dialog(name);
    await expect(popup.locator(".dialog-heading").getByRole("heading", { name, exact: true })).toBeVisible();
    await expect(popup.locator(".dialog-actions").getByRole("button", { name: action, exact: true })).toBeInViewport({ ratio: 1 });
    return popup;
  }
  await button(page, "Import JSON").click();
  const importer = await opened("Import JSON", "Import diagram");
  await expect(importer.getByLabel("JSON file")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(button(page, "Import JSON")).toBeFocused();

  await button(page, "New diagram").click();
  const create = await opened("New diagram", "Create diagram");
  await create.getByRole("textbox", { name: "Diagram name" }).fill("Popup preview");
  await create.getByRole("button", { name: "Create diagram", exact: true }).click();
  const canvas = page.getByRole("region", { name: "Diagram canvas" });
  await button(page, "Insert Process").click();
  await canvas.press("Enter");
  const label = await opened("Edit label", "Apply");
  const input = label.getByRole("textbox", { name: "Label", exact: true });
  await expect(input).toBeFocused();
  await input.fill("Client Business System");
  if (info.project.name === "chrome") await page.screenshot({ path: info.outputPath("edit-label-light.png") });
  await label.getByRole("button", { name: "Apply", exact: true }).click();
  await expect(label).toHaveCount(0);
  await expect(canvas).toBeFocused();
  await expect(canvas.getByText("Client Business System", { exact: true })).toBeVisible();

  await button(page, "Connect to…").click();
  await opened("Connect to…", "Connect");
  await page.keyboard.press("Escape");
  await expect(button(page, "Connect to…")).toBeFocused();

  await button(page, "Delete diagram Popup preview").click();
  const remove = await opened("Delete diagram", "Delete diagram");
  await expect(remove.getByRole("button", { name: "Cancel" })).toBeFocused();
  await expect(remove.getByRole("button", { name: "Delete diagram", exact: true })).toHaveClass(/\bdanger\b/);
  await page.keyboard.press("Escape");

  await page.emulateMedia({ colorScheme: "dark" });
  await expect(theme(page)).toHaveAttribute("data-theme", "dark");
  await page.setViewportSize({ width: 850, height: 350 });
  await button(page, "Export").click();
  const exporter = await opened("Export diagram", "Download");
  await expect(exporter.getByLabel("Format")).toBeFocused();
  expect(await exporter.locator(".dialog-body").evaluate((body) => body.scrollHeight > body.clientHeight)).toBe(true);
  if (info.project.name === "chrome") await page.screenshot({ path: info.outputPath("export-dark.png") });
  await page.keyboard.press("Escape");
  await expect(button(page, "Export")).toBeFocused();
  await button(page, "Keyboard shortcuts").press("Enter");
  const shortcuts = dialog("Keyboard shortcuts");
  await expect(shortcuts).toBeVisible();
  expect(await shortcuts.locator(".dialog-body").evaluate((body) => body.scrollHeight > body.clientHeight)).toBe(true);
  await expect(shortcuts.getByRole("button", { name: "Close", exact: true })).toBeInViewport({ ratio: 1 });
  await shortcuts.getByRole("button", { name: "Close", exact: true }).press("Enter");
  await expect(button(page, "Keyboard shortcuts")).toBeFocused();
});

async function download(page: Page, format: "json" | "svg" | "png") {
  await button(page, "Export").click();
  const dialog = page.getByRole("dialog", { name: "Export diagram" });
  await dialog.getByLabel("Format").selectOption(format);
  const [file] = await Promise.all([page.waitForEvent("download"), button(page, "Download").click()]);
  const bytes = await readFile(await file.path());
  expect(bytes.length).toBeGreaterThan(0);
  await dialog.getByRole("button", { name: "Close", exact: true }).click();
  return bytes;
}

test("DGS-04 appearance resolves before hydration, follows the system live and persists per origin", async ({ page, context, request }) => {
  test.setTimeout(60_000);
  const prepaint = await context.newPage();
  await prepaint.emulateMedia({ colorScheme: "dark" });
  await prepaint.route("**/_next/**/*.js", (route) => route.abort());
  await prepaint.goto("/", { waitUntil: "domcontentloaded" });
  await expect(theme(prepaint)).toHaveAttribute("data-theme", "dark");
  await expect(prepaint.locator("body")).toHaveCSS("background-color", "rgb(12, 21, 35)");
  await expect(prepaint.getByRole("img", { name: "Nodary" })).toHaveCSS("background-image", /nodary-horizontal-on-dark\.webp/);
  await prepaint.close();

  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") pageErrors.push(message.text()); });
  await page.goto("/");
  await expect(appearance(page)).toHaveValue("system");
  await appearance(page).focus();
  await expect(appearance(page)).toHaveCSS("outline-color", "rgb(84, 216, 203)");
  await appearance(page).press("Home");
  await expect(appearance(page)).toHaveValue("light");
  await expect(theme(page)).toHaveAttribute("data-theme", "light");
  await expect(page.getByRole("img", { name: "Nodary" })).toHaveCSS("background-image", /nodary-horizontal\.webp/);
  await expect(page.locator("body")).toHaveCSS("transition-duration", "0s");
  await page.reload();
  await expect(appearance(page)).toHaveValue("light");
  await expect(theme(page)).toHaveAttribute("data-theme", "light");

  const other = await context.newPage();
  await other.goto("/");
  await appearance(other).selectOption("dark");
  await expect(appearance(page)).toHaveValue("dark");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(theme(page)).toHaveAttribute("data-theme", "dark");
  await appearance(page).selectOption("system");
  await expect(theme(page)).toHaveAttribute("data-theme", "light");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(theme(page)).toHaveAttribute("data-theme", "dark");
  await expect(theme(page)).toHaveCSS("color-scheme", "dark");
  await expect(appearance(page)).toHaveValue("system");
  await expect(page.locator("link[rel=icon]")).toHaveAttribute("href", /^\/favicon\.ico(?:\?|$)/);
  await expect(page.locator("link[rel=apple-touch-icon]")).toHaveAttribute("href", "/02-icons/apple-touch-icon.png");
  for (const asset of ["/favicon.ico", "/02-icons/apple-touch-icon.png"]) {
    expect((await request.get(asset)).ok(), asset).toBe(true);
  }
  expect(pageErrors).toEqual([]);
});

test("DGS-04 appearance stays usable when localStorage is unavailable", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", { get() { throw new DOMException("Denied", "SecurityError"); } });
  });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await expect(theme(page)).toHaveAttribute("data-theme", "dark");
  await appearance(page).selectOption("light");
  await expect(theme(page)).toHaveAttribute("data-theme", "light");
  await page.reload();
  await expect(appearance(page)).toHaveValue("system");
  await expect(theme(page)).toHaveAttribute("data-theme", "dark");
});

test("DGS-04/05/08 appearance preserves a legacy document, live editor state and all three exports", async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto("/");
  await appearance(page).selectOption("light");
  await button(page, "Import JSON").click();
  await page.getByLabel("JSON file").setInputFiles({
    name: "previous-design.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(architecture)),
  });
  await button(page, "Import diagram").click();
  const canvas = page.getByRole("region", { name: "Diagram canvas" });
  await expect(canvas).toBeVisible();
  const editorUrl = page.url();
  const line = page.locator(".connection-line").first();
  await expect(line).toHaveAttribute("stroke", architecture.document.edges[0].style.stroke);
  const picker = page.getByRole("combobox", { name: "Find an object" });
  const node = page.locator(".projection .diagram-node").first();
  await picker.selectOption((await node.locator("..").getAttribute("data-id"))!);
  const label = page.getByRole("textbox", { name: "Label", exact: true });
  const originalLabel = await label.inputValue();
  await label.fill("Legacy system");
  await label.press("Control+Enter");
  await expect(label).toHaveValue("Legacy system");
  await picker.selectOption((await line.getAttribute("data-edge-id"))!);
  await expect(line).toHaveAttribute("data-selected", "true");
  const authoredStroke = await line.getAttribute("stroke");
  await button(page, "Zoom in").click();
  await expect(button(page, "Undo")).toBeEnabled();
  await expect(page.getByText("Saved locally", { exact: true })).toBeVisible();
  const viewport = await page.locator(".react-flow__viewport").getAttribute("style");
  const selection = page.locator(".connection-selection");
  await expect(selection).toHaveCSS("stroke", "rgb(8, 118, 111)");
  const formats = ["json", "svg", "png"] as const;
  const lightFiles = new Map();
  for (const format of formats) lightFiles.set(format, await download(page, format));

  await appearance(page).selectOption("dark");
  expect(page.url()).toBe(editorUrl);
  await expect(canvas).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(canvas.locator(".react-flow")).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(page.locator(".canvas-area")).toHaveCSS("background-color", "rgb(14, 25, 40)");
  await expect(canvas.locator(".canvas-grid")).toHaveCSS("background-image", /44, 62, 84/);
  await expect(line).toHaveAttribute("data-selected", "true");
  await expect(line).toHaveAttribute("stroke", authoredStroke!);
  await expect(selection).toHaveCSS("stroke", "rgb(84, 216, 203)");
  await expect(page.locator(".react-flow__viewport")).toHaveAttribute("style", viewport!);
  await expect(page.getByText("Saved locally", { exact: true })).toBeVisible();
  for (const format of formats) expect(await download(page, format)).toEqual(lightFiles.get(format));
  await button(page, "Undo").click();
  await expect(button(page, "Redo")).toBeEnabled();
  await expect(node.locator(".diagram-label")).toHaveText(originalLabel);
  await button(page, "Redo").click();
  await expect(node.locator(".diagram-label")).toHaveText("Legacy system");
  await expect(page.getByText("Saved locally", { exact: true })).toBeVisible();
  await page.reload();
  await expect(line).toHaveAttribute("stroke", authoredStroke!);
  await expect(appearance(page)).toHaveValue("dark");
  await expect(page.locator(".react-flow__viewport")).toHaveAttribute("style", viewport!);
});

test("DGS-04 branded library and canvas remain usable at desktop and tablet sizes", async ({ page }, info) => {
  await page.addInitScript((key) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, "invalid-value");
  }, appearanceKey);
  for (const mode of ["light", "dark"]) {
    await page.goto("/");
    if (mode === "light") await expect(appearance(page)).toHaveValue("system");
    await appearance(page).selectOption(mode);
    for (const [width, height] of [[1920, 1080], [1440, 900], [1366, 768], [1280, 720], [820, 900], [600, 820]]) {
      await page.setViewportSize({ width, height });
      await expect(appearance(page)).toBeInViewport();
      await expect(button(page, "New diagram")).toBeInViewport();
      expect(await page.locator("html").evaluate((html) => html.scrollWidth)).toBe(width);
      if (info.project.name === "chrome" && width === 1440) {
        await page.evaluate(() => document.fonts.ready);
        await page.screenshot({ path: info.outputPath(`library-${mode}.png`) });
      }
    }
    await page.getByRole("link", { name: "Open sample diagram" }).click();
    await expect(appearance(page)).toHaveValue(mode);
    await expect(page.getByRole("img", { name: "Nodary" })).toHaveCSS("background-image", /nodary-symbol/);
    for (const [width, height] of [[1920, 1080], [1440, 900], [1366, 768], [1280, 720], [820, 900]]) {
      await page.setViewportSize({ width, height });
      await expect(appearance(page)).toBeInViewport();
      await expect(button(page, "Fit diagram")).toBeInViewport();
      await expect(button(page, "Properties")).toBeInViewport();
      expect(await page.locator("html").evaluate((html) => html.scrollWidth)).toBe(width);
      if (info.project.name === "chrome" && width === 1440) {
        await button(page, "Fit diagram").click();
        await page.evaluate(() => document.fonts.ready);
        await page.screenshot({ path: info.outputPath(`editor-${mode}.png`) });
      }
    }
  }
});
