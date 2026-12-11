import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { writeFile } from "node:fs/promises";
import { inspectorSummary } from "../inspector";

test.use({ colorScheme: process.env.NODARY_COLOR_SCHEME === "dark" ? "dark" : "light" });

type Finding = { id: string; impact: string | null; nodes: { target: string[]; failureSummary?: string }[] };
type Scanner = { axe: { run(): Promise<{ violations: Finding[]; incomplete: Finding[] }> } };
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

function contrast(a: string, b: string) {
  const luminance = (color: string) => {
    const bytes = color.startsWith("#") ? color.slice(1).match(/../g)!.map((n) => parseInt(n, 16)) :
      color.match(/[\d.]+/g)!.slice(0, 3).map(Number);
    const [r, g, blue] = bytes.map((n) => n / 255).map((v) => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
    return .2126 * r + .7152 * g + .0722 * blue;
  };
  const first = luminance(a), second = luminance(b);
  return (Math.max(first, second) + .05) / (Math.min(first, second) + .05);
}

async function colors(target: ReturnType<Page["locator"]>) {
  return target.evaluate((element) => {
    const style = getComputedStyle(element);
    let background = style.backgroundColor;
    for (let parent = element.parentElement; parent && (background === "rgba(0, 0, 0, 0)" || background === "transparent"); parent = parent.parentElement) {
      background = getComputedStyle(parent).backgroundColor;
    }
    return { text: style.color, background, border: style.borderTopColor, outline: style.outlineColor,
      outlineStyle: style.outlineStyle, outlineWidth: parseFloat(style.outlineWidth), fontSize: parseFloat(style.fontSize) };
  });
}

async function scan(page: Page, info: TestInfo, state: string, all: Finding[]) {
  const result = await page.evaluate(() => (window as unknown as Scanner).axe.run());
  await writeFile(info.outputPath(`${state}.json`), JSON.stringify(result, null, 2));
  all.push(...result.violations);
}

test("NFR-05 scans library, editor, properties, file dialogs and recovery states with axe", async ({ page, context }, info) => {
  test.setTimeout(120_000);
  const axePath = process.env.NODARY_AXE_PATH;
  if (!axePath) throw Error("Set NODARY_AXE_PATH to the reviewed local axe.min.js file.");
  await context.addInitScript({ path: axePath });
  const violations: Finding[] = [];
  const checks: { target: string; text: number; control?: number }[] = [];
  async function verify(target: Parameters<typeof colors>[0], name: string, boundary = false) {
    const paint = await colors(target);
    const text = contrast(paint.text, paint.background);
    expect(text, name).toBeGreaterThanOrEqual(paint.fontSize >= 24 ? 3 : 4.5);
    const control = boundary ? contrast(paint.border, paint.background) : undefined;
    if (control !== undefined) expect(control, name).toBeGreaterThanOrEqual(3);
    checks.push({ target: name, text, control });
  }
  await page.goto("/");
  await expect(page.getByText("No diagrams yet")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", process.env.NODARY_COLOR_SCHEME === "dark" ? "dark" : "light");
  await verify(page.getByRole("combobox", { name: "Appearance" }), "Appearance selector", true);
  await verify(page.getByRole("heading", { name: "Nodary diagram library" }), "Library heading");
  await verify(button(page, "New diagram"), "Primary button");
  await scan(page, info, "library", violations);
  const importer = button(page, "Import JSON");
  await page.keyboard.press("Tab");
  await expect(importer).toBeFocused();
  const focus = await colors(importer);
  expect(focus.outlineStyle).toBe("solid");
  expect(focus.outlineWidth).toBeGreaterThanOrEqual(2);
  expect(contrast(focus.outline, focus.background)).toBeGreaterThanOrEqual(3);
  await importer.press("Enter");
  const importDialog = page.getByRole("dialog", { name: "Import JSON" });
  await expect(importDialog.getByLabel("JSON file")).toBeFocused();
  await importDialog.getByLabel("JSON file").setInputFiles({
    name: "invalid.json", mimeType: "application/json", buffer: Buffer.from("[}"),
  });
  await expect(importDialog.getByRole("alert")).toContainText("INVALID_JSON");
  await verify(importDialog.getByRole("alert"), "Import diagnostic");
  await scan(page, info, "import-error", violations);
  await page.keyboard.press("Escape");
  await expect(importer).toBeFocused();
  const newDiagram = button(page, "New diagram");
  await newDiagram.press("Enter");
  const create = page.getByRole("dialog", { name: "New diagram" });
  await expect(create).toBeVisible();
  await scan(page, info, "new-diagram", violations);
  await create.getByRole("radio", { name: "IT architecture", exact: true }).check();
  await create.getByRole("button", { name: "Create diagram", exact: true }).click();
  const canvas = page.getByRole("region", { name: "Diagram canvas" });
  await expect(canvas).toBeVisible();
  await scan(page, info, "editor", violations);
  const props = page.getByRole("complementary", { name: "Properties" });
  const first = await page.locator(".projection .diagram-node").first().locator("..").getAttribute("data-id");
  const picker = props.getByRole("combobox", { name: "Find an object" });
  await picker.selectOption(first!);
  await expect(props.getByRole("button", { name: "Connect to…" })).toBeEnabled();
  await verify(props.getByRole("textbox", { name: "Label", exact: true }), "Properties label editor", true);
  await verify(props.getByRole("combobox", { name: "Font family", exact: true }), "Font family", true);
  const textAlignment = props.getByRole("group", { name: "Text alignment" });
  const alignLeft = textAlignment.getByRole("button", { name: "Align left", exact: true });
  await verify(alignLeft, "Text alignment button", true);
  await alignLeft.press("Tab");
  const alignCenter = textAlignment.getByRole("button", { name: "Align center", exact: true });
  await expect(alignCenter).toBeFocused();
  const alignmentFocus = await colors(alignCenter);
  expect(alignmentFocus.outlineStyle).toBe("solid");
  expect(contrast(alignmentFocus.outline, alignmentFocus.background)).toBeGreaterThanOrEqual(3);
  await verify(page.getByRole("tab", { name: "Flowchart", exact: true }), "Palette category");
  const summary = inspectorSummary(page, "Position & size");
  await verify(summary, "Position & size disclosure");
  await summary.press("Enter");
  const summaryFocus = await colors(summary);
  expect(summaryFocus.outlineStyle).toBe("solid");
  expect(summaryFocus.outlineWidth).toBeGreaterThanOrEqual(2);
  expect(contrast(summaryFocus.outline, summaryFocus.background)).toBeGreaterThanOrEqual(3);
  await verify(props.getByRole("textbox", { name: "Width", exact: true }), "Expanded geometry field", true);
  const statuses = await page.locator(".diagram-node [data-status]").evaluateAll((items) => items.map((item) => ({
    label: item.querySelector("text")?.textContent, text: item.querySelector("text")!.getAttribute("fill")!,
    background: item.querySelector("rect")!.getAttribute("fill")!, marker: item.querySelector("circle")!.getAttribute("fill")!,
  })));
  expect(new Set(statuses.map(({ label }) => label))).toEqual(new Set(["Completed", "In progress", "Pending"]));
  for (const paint of statuses) {
    const text = contrast(paint.text, paint.background);
    const control = contrast(paint.marker, paint.background);
    expect(text).toBeGreaterThanOrEqual(4.5);
    expect(control).toBeGreaterThanOrEqual(3);
    checks.push({ target: paint.label!, text, control });
  }
  await scan(page, info, "properties", violations);
  await canvas.press("Enter");
  const editLabel = page.getByRole("dialog", { name: "Edit label", exact: true });
  await expect(editLabel.getByRole("textbox", { name: "Label", exact: true })).toBeFocused();
  await verify(editLabel.getByRole("button", { name: "Apply", exact: true }), "Apply label");
  await verify(editLabel.getByRole("button", { name: "Cancel", exact: true }), "Cancel label", true);
  await scan(page, info, "edit-label", violations);
  await page.keyboard.press("Escape");
  await expect(canvas).toBeFocused();
  await props.getByRole("button", { name: "Connect to…" }).press("Enter");
  const connector = page.getByRole("dialog", { name: "Connect to…" });
  await expect(connector.getByLabel("Target component")).toBeVisible();
  await expect(connector.getByLabel("Source point").getByRole("option")).toHaveText(["Top", "Right", "Bottom", "Left"]);
  const access = await context.newCDPSession(page);
  try {
    const { nodes } = await access.send("Accessibility.getFullAXTree");
    const named = nodes.filter((item) => !item.ignored).map((item) => item.name?.value);
    expect(named).toContain("Connect to…");
    expect(named).toContain("Source point on Users");
    expect(named).toContain("Target component");
  } finally { await access.detach(); }
  await scan(page, info, "connection", violations);
  await page.keyboard.press("Escape");
  await expect(props.getByRole("button", { name: "Connect to…" })).toBeFocused();
  const exporter = button(page, "Export");
  await verify(exporter, "Export toolbar button");
  await exporter.press("Enter");
  const exportDialog = page.getByRole("dialog", { name: "Export diagram" });
  await expect(exportDialog.getByLabel("Format")).toBeFocused();
  await verify(exportDialog.getByLabel("Format"), "Export format", true);
  await scan(page, info, "export", violations);
  await page.keyboard.press("Escape");
  await expect(exporter).toBeFocused();
  await page.evaluate(() => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open("diagramming-system", 20);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => { request.result.close(); resolve(); };
  }));
  await expect(page.getByText("Save failed", { exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "Storage recovery" })).toBeVisible();
  await verify(page.getByText("Save failed", { exact: true }), "Recovery save status");
  await scan(page, info, "recovery", violations);
  await writeFile(info.outputPath("contrast-checks.json"), JSON.stringify(checks, null, 2));
  expect(violations.filter((item) => item.impact === "critical" || item.impact === "serious")).toEqual([]);
});
