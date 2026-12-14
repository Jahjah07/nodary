import { expect, test, type Locator, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { inspectorSummary, openInspectorSection } from "../inspector";

test.use({ viewport: { width: 1520, height: 1050 } });
const canvas = (page: Page) => page.getByRole("region", { name: "Diagram canvas" });
const inspector = (page: Page) => page.getByRole("complementary", { name: "Properties" });
const field = (page: Page, name: string) => name === "Label" || name === "Boundary title"
  ? inspector(page).getByRole("textbox", { name, exact: true })
  : ["Find an object", "Connector route", "Arrow direction", "Stroke style", "Font family", "Status", "Parent boundary",
      "Vertical alignment", "Label orientation", "Label border"].includes(name)
    ? inspector(page).getByRole("combobox", { name, exact: true }) : inspector(page).getByLabel(name, { exact: true });
const graphic = (page: Page, type: string) => page.locator(`.projection [data-component="${type}"]`);
const picker = (page: Page) => field(page, "Find an object");
const renderedLabel = (node: Locator) => node.locator(".diagram-label, .frame-title");
const alignment = (page: Page) => inspector(page).getByRole("group", { name: "Text alignment" });
const alignButton = (page: Page, side: "left" | "center" | "right") => alignment(page).getByRole("button", { name: `Align ${side}`, exact: true });
const nodeId = (node: Locator) => node.locator("..").getAttribute("data-id");
async function open(page: Page, name: string, category = "general") {
  await page.goto("/");
  await page.getByRole("button", { name: "New diagram" }).click();
  const dialog = page.getByRole("dialog", { name: "New diagram" });
  await dialog.getByRole("textbox", { name: "Diagram name" }).fill(name);
  await dialog.getByLabel("Category").selectOption(category);
  await dialog.getByRole("button", { name: "Create diagram" }).click();
  await expect(canvas(page)).toBeVisible();
}
async function enter(locator: Locator, value: string) {
  await locator.fill(value);
  await locator.press("Enter");
}
async function label(page: Page, text: string, name = "Label") {
  const control = field(page, name);
  await control.fill(text);
  await control.press("Control+Enter");
  await expect(control).toHaveValue(text);
  await expect(inspector(page).getByRole("alert")).toHaveCount(0);
}
async function insert(page: Page, name: string, type: string, x: number, y: number) {
  await page.getByRole("button", { name: `Insert ${name}`, exact: true }).click();
  const node = graphic(page, type);
  await expect(node).toHaveAttribute("data-selected", "true");
  await openInspectorSection(page, "Position & size");
  await enter(field(page, "X"), String(x));
  await enter(field(page, "Y"), String(y));
  await expect(field(page, "Y")).toHaveValue(String(y));
  return node;
}
async function select(page: Page, node: Locator) {
  await picker(page).selectOption((await nodeId(node))!);
}
async function link(page: Page, from: Locator, to: Locator, sourcePoint = "right", targetPoint = "left") {
  await select(page, from);
  await inspector(page).getByRole("button", { name: "Connect to…" }).click();
  const dialog = page.getByRole("dialog", { name: "Connect to…" });
  await dialog.getByLabel(/Source point/).selectOption(sourcePoint);
  await dialog.getByLabel("Target component").selectOption((await nodeId(to))!);
  await dialog.getByLabel("Target point").selectOption(targetPoint);
  await dialog.getByRole("button", { name: "Connect", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  return page.locator(".connection-line[data-selected='true']");
}
async function clickShape(page: Page, node: Locator, clicks = 1) {
  const box = (await node.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { clickCount: clicks });
}

test("CR-09 / UX-08, PE-28–38 styles standalone arrows and preserves rotated connector labels", async ({ page }) => {
  await open(page, "Arrow styling");
  const arrow = await insert(page, "Block Arrow", "general.arrow", 170, 460);
  const box = await insert(page, "Hexagon", "general.hexagon", 170, 100);
  await expect(page.locator(".connection-line")).toHaveCount(0);
  await select(page, arrow);
  const span = renderedLabel(arrow).locator("tspan");
  const y = () => span.getAttribute("y").then(Number);
  const middle = await y();
  await field(page, "Vertical alignment").selectOption("top");
  expect(await y()).toBeLessThan(middle);
  await field(page, "Vertical alignment").selectOption("bottom");
  expect(await y()).toBeGreaterThan(middle);
  await alignButton(page, "right").press("Enter");
  await openInspectorSection(page, "Appearance");
  await enter(field(page, "Fill colour"), "#BBCCDD");
  await expect(arrow.locator("path").first()).toHaveAttribute("fill", "#BBCCDD");

  await link(page, arrow, box, "top", "bottom");
  await label(page, "Bottom to top\nSecond line");
  await openInspectorSection(page, "Connector label");
  await field(page, "Label orientation").selectOption("down");
  const paintedLabel = page.locator(".diagram-edge-label");
  await expect(paintedLabel.locator("g").first()).toHaveAttribute("transform", /rotate\(90\)/);
  await field(page, "Label orientation").selectOption("up");
  await field(page, "Label border").selectOption("solid");
  await enter(field(page, "Label border colour"), "#345678");
  await enter(field(page, "Label fill colour"), "#FEDCBA");
  await enter(field(page, "Label fill opacity"), ".45");
  await expect(paintedLabel.locator("g").first()).toHaveAttribute("transform", /rotate\(-90\)/);
  await expect(paintedLabel.locator("rect")).toHaveAttribute("stroke", "#345678");
  await expect(paintedLabel.locator("rect")).toHaveAttribute("fill", "#FEDCBA");
  await expect(paintedLabel.locator("rect")).toHaveAttribute("fill-opacity", "0.45");
  await expect(paintedLabel.locator("tspan")).toHaveText(["Bottom to top", "Second line"]);

  await expect(page.getByText("Saved locally", { exact: true })).toBeVisible();
  await page.reload();
  await expect(paintedLabel.locator("g").first()).toHaveAttribute("transform", /rotate\(-90\)/);
  await expect(paintedLabel.locator("rect")).toHaveAttribute("fill-opacity", "0.45");
  await select(page, arrow);
  await expect(field(page, "Vertical alignment")).toHaveValue("bottom");

  await page.getByRole("button", { name: "Export", exact: true }).press("Enter");
  const exporter = page.getByRole("dialog", { name: "Export diagram", exact: true });
  for (const format of ["svg", "json", "png"]) {
    await exporter.getByLabel("Format").selectOption(format);
    const [file] = await Promise.all([page.waitForEvent("download"), exporter.getByRole("button", { name: "Download", exact: true }).click()]);
    const bytes = await readFile(await file.path());
    if (format === "svg") {
      expect(bytes.toString()).toContain("rotate(-90)");
      expect(bytes.toString()).toContain('fill="#FEDCBA" fill-opacity="0.45" stroke="#345678"');
    } else if (format === "json") {
      const { document } = JSON.parse(bytes.toString());
      expect(document.nodes[0]).toMatchObject({ type: "general.arrow", style: { fill: "#BBCCDD", text: { verticalAlign: "bottom" } } });
      expect(document.edges[0].style).toMatchObject({ labelOrientation: "up", labelBorder: "solid", labelBorderColor: "#345678",
        labelFill: "#FEDCBA", labelFillOpacity: .45 });
    } else expect(bytes.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
  }
});

test("UX-08 / PE-28/29 line formatting is atomic, persists and exports with the label", async ({ page }) => {
  await open(page, "Line formatting");
  await page.getByRole("button", { name: "Insert Process", exact: true }).press("Enter");
  await field(page, "Font family").selectOption("mono");
  const bold = inspector(page).getByRole("button", { name: "Bold" });
  const inspectorSize = field(page, "Font size");
  const boldBox = await bold.boundingBox();
  await inspectorSize.fill("16");
  await expect(inspector(page).getByRole("button", { name: "Apply", exact: true })).toHaveCount(0);
  expect(await bold.boundingBox()).toEqual(boldBox);
  await inspectorSize.press("Enter");
  const spans = renderedLabel(graphic(page, "flow.process")).locator("tspan");
  await expect(spans.first()).toHaveCSS("font-size", "16px");
  await inspectorSize.fill("17");
  await inspectorSize.press("Tab");
  await expect(spans.first()).toHaveCSS("font-size", "17px");
  await inspectorSize.fill("18");
  await inspectorSize.press("Escape");
  await expect(inspectorSize).toHaveValue("17");
  await bold.press("Enter");
  await canvas(page).press("Enter");
  const dialog = page.getByRole("dialog", { name: "Edit label", exact: true });
  const labelDialogElement = page.locator('dialog[aria-labelledby="label-edit-title"]');
  const text = dialog.getByRole("textbox", { name: "Label", exact: true });
  const lineSize = dialog.getByRole("textbox", { name: "Font size", exact: true });
  await text.fill("Heading\nDetails");
  const line = dialog.getByRole("combobox", { name: "Line", exact: true });
  await expect(line).toHaveValue("0");
  await lineSize.fill("24");
  await line.selectOption("1");
  await dialog.getByRole("combobox", { name: "Weight", exact: true }).selectOption("normal");
  await dialog.getByRole("combobox", { name: "Font family", exact: true }).selectOption("serif");
  await dialog.getByRole("combobox", { name: "Style", exact: true }).selectOption("italic");
  await lineSize.fill("73");
  await text.press("Control+Enter");
  await expect(dialog.getByRole("alert")).toContainText("between 8 and 72 for line 2");
  await expect(lineSize).toBeFocused();
  await lineSize.fill("12.5");
  await text.press("Control+Enter");
  await expect(labelDialogElement).toHaveCount(0);
  await expect(spans).toHaveText(["Heading", "Details"]);
  await expect(spans.first()).toHaveCSS("font-size", "24px");
  await expect(spans.last()).toHaveCSS("font-size", "12.5px");
  await expect(spans.first()).toHaveCSS("font-weight", "700");
  await expect(spans.last()).toHaveCSS("font-weight", "400");
  await expect(spans.last()).toHaveCSS("font-style", "italic");
  await expect(spans.last()).toHaveCSS("font-family", /Times New Roman/);
  await canvas(page).press("Enter");
  await dialog.getByRole("combobox", { name: "Line", exact: true }).selectOption("1");
  await dialog.getByRole("combobox", { name: "Weight", exact: true }).selectOption("bold");
  await page.keyboard.press("Escape");
  await expect(labelDialogElement).toHaveCount(0);
  await expect(spans.last()).toHaveCSS("font-weight", "400");
  await page.getByRole("button", { name: "Undo", exact: true }).press("Enter");
  await expect(spans).toHaveText(["Process"]);
  await page.getByRole("button", { name: "Redo", exact: true }).press("Enter");
  await expect(spans).toHaveText(["Heading", "Details"]);
  await canvas(page).press("Enter");
  await dialog.getByRole("combobox", { name: "Line", exact: true }).selectOption("1");
  await dialog.getByRole("combobox", { name: "Weight", exact: true }).selectOption("");
  await lineSize.fill("");
  await dialog.getByRole("button", { name: "Apply", exact: true }).press("Enter");
  await expect(spans.last()).toHaveCSS("font-weight", "700");
  await expect(spans.last()).toHaveCSS("font-size", "17px");
  await expect(spans).toHaveText(["Heading", "Details"]);
  await page.getByRole("button", { name: "Undo", exact: true }).press("Enter");
  await expect(spans.last()).toHaveCSS("font-weight", "400");
  await expect(page.getByText("Saved locally", { exact: true })).toBeVisible();
  await page.reload();
  await expect(spans.last()).toHaveCSS("font-style", "italic");
  await expect(spans.last()).toHaveCSS("font-size", "12.5px");

  await page.getByRole("button", { name: "Export", exact: true }).press("Enter");
  const exporter = page.getByRole("dialog", { name: "Export diagram", exact: true });
  for (const format of ["svg", "json", "png"]) {
    await exporter.getByLabel("Format").selectOption(format);
    const [file] = await Promise.all([page.waitForEvent("download"), exporter.getByRole("button", { name: "Download", exact: true }).click()]);
    const bytes = await readFile(await file.path());
    if (format === "svg") expect(bytes.toString()).toMatch(/<tspan [^>]*font-family="Times New Roman[^"]*" font-weight="normal" font-style="italic" font-size="12.5">Details<\/tspan>/);
    if (format === "json") expect(JSON.parse(bytes.toString()).document.nodes[0].style.text.lineStyles)
      .toEqual([{ fontSize: 24 }, { fontFamily: "serif", fontWeight: "normal", fontStyle: "italic", fontSize: 12.5 }]);
    if (format === "png") expect(bytes.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  }
});

test("DGS-04 UX-05/06/08/14 guides a flowchart from insertion to export", async ({ page }, info) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ colorScheme: "light" });
  await open(page, "Request review", "flowchart");
  await page.getByRole("button", { name: "Insert Start / End", exact: true }).press("Enter");
  const start = graphic(page, "flow.terminator");
  await expect(start).toHaveAttribute("data-selected", "true");
  await expect(field(page, "Label")).toBeInViewport();
  await expect(field(page, "Font family")).toBeInViewport();
  await expect(field(page, "Width")).toBeHidden();
  await expect(field(page, "Fill colour")).toBeHidden();
  await expect(field(page, "Parent boundary")).toBeHidden();
  await label(page, "Receive request");
  const position = inspectorSummary(page, "Position & size");
  const details = position.locator("..");
  await position.press("Enter");
  await expect(position).toBeFocused();
  await expect(position).toHaveCSS("outline-style", "solid");
  await expect(details).toHaveAttribute("open", "");
  const width = field(page, "Width");
  const initialWidth = await width.inputValue();
  await width.fill("0");
  await position.click();
  await expect(details).toHaveAttribute("open", "");
  await expect(width).toBeFocused();
  await expect(inspector(page).getByRole("alert")).toBeVisible();
  await width.press("Escape");
  await expect(width).toHaveValue(initialWidth);
  await width.fill("200");
  await position.click();
  await expect(details).not.toHaveAttribute("open", "");
  await expect(start.locator("rect")).toHaveAttribute("width", "200");

  await openInspectorSection(page, "Position & size");
  await enter(field(page, "X"), "65");
  await enter(field(page, "Y"), "300");
  const process = await insert(page, "Process", "flow.process", 300, 300);
  await label(page, "Review request");
  const decision = await insert(page, "Decision", "flow.decision", 550, 300);
  await label(page, "Approve?");
  const approved = await insert(page, "Document", "flow.document", 780, 175);
  await label(page, "Send approval");
  const returned = await insert(page, "Input / Output", "flow.input_output", 780, 470);
  await label(page, "Request changes");
  await link(page, start, process);
  await link(page, process, decision);
  await link(page, decision, approved);
  await label(page, "Yes");
  await link(page, decision, returned, "bottom", "left");
  await label(page, "No");
  await page.getByRole("button", { name: "Fit diagram" }).click();
  await select(page, decision);
  await expect(page.getByRole("button", { name: "Connect to…" })).toBeInViewport();
  const exportButton = page.getByRole("button", { name: "Export", exact: true });
  await expect(exportButton).toBeInViewport({ ratio: 1 });
  await expect(page.getByText("Saved locally", { exact: true })).toBeVisible();
  await page.screenshot({ path: info.outputPath("editor-light.png"), animations: "disabled" });
  await exportButton.click();
  const dialog = page.getByRole("dialog", { name: "Export diagram" });
  await dialog.getByLabel("Format").selectOption("svg");
  const download = page.waitForEvent("download");
  await dialog.getByRole("button", { name: "Download", exact: true }).click();
  const file = await download;
  expect(await file.failure()).toBeNull();
  const stream = await file.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(chunk);
  const svg = Buffer.concat(chunks).toString("utf8");
  for (const words of ["Receive request", "Review request", "Approve?", "Yes", "No", "Send approval", "Request changes"]) {
    expect(svg.replaceAll(/<[^>]+>/g, "")).toContain(words);
  }
  expect(svg.match(/<polyline /g)).toHaveLength(4);
  await dialog.getByRole("button", { name: "Close", exact: true }).click();

  await page.emulateMedia({ colorScheme: "dark" });
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "Fit diagram" }).click();
  for (const [control, container] of [[exportButton, ".editor-toolbar"], [field(page, "Font family"), ".panel-scroll"]] as const) {
    await expect.poll(() => control.evaluate((element, selector) => {
      const box = element.getBoundingClientRect();
      const panel = element.closest(selector)!.getBoundingClientRect();
      return box.width > 0 && box.height > 0 && box.left >= panel.left && box.right <= panel.right &&
        box.top >= panel.top && box.bottom <= panel.bottom;
    }, container)).toBe(true);
  }
  await page.screenshot({ path: info.outputPath("editor-dark.png"), animations: "disabled" });
  await page.setViewportSize({ width: 1000, height: 768 });
  await expect(inspector(page)).toHaveCount(0);
  const toggle = page.getByRole("button", { name: "Properties", exact: true });
  await toggle.press("Enter");
  await expect(inspector(page).getByRole("heading", { name: "Properties", exact: true })).toBeFocused();
  await expect(field(page, "Label")).toBeInViewport();
  await expect(field(page, "Font family")).toBeInViewport();
  await expect(field(page, "Width")).toBeHidden();
  await page.screenshot({ path: info.outputPath("editor-drawer-dark.png"), animations: "disabled" });
  await page.keyboard.press("Escape");
  await expect(toggle).toBeFocused();
  await expect(inspector(page)).toHaveCount(0);
});

test("CI-14/15/16 direct and inspector drafts preserve Unicode, IME, native undo and measured geometry", async ({ page }, info) => {
  await open(page, "Typography and content fitting");
  const process = await insert(page, "Process", "flow.process", 125, 125);
  const width = field(page, "Width");
  const height = field(page, "Height");
  await expect(height).toHaveValue("64");
  const input = field(page, "Label");
  await input.focus();
  await input.press("End");
  await page.keyboard.type("X");
  await input.press("Control+z");
  await expect(input).toHaveValue("Process");
  await expect(renderedLabel(process)).toHaveText("Process");
  await input.fill("bad\uFFFF label");
  await input.press("Control+Enter");
  await expect(inspector(page).getByRole("alert")).toContainText("U+FFFF");
  await expect(input).toHaveValue("bad\uFFFF label");
  await expect(renderedLabel(process)).toHaveText("Process");
  await field(page, "Font size").focus();
  await expect(input).toBeFocused();
  await expect(input).toHaveValue("bad\uFFFF label");
  await input.press("Escape");
  await expect(input).toHaveValue("Process");

  await input.fill("Composed");
  await input.dispatchEvent("compositionstart");
  await input.press("Control+Enter");
  await expect(renderedLabel(process)).toHaveText("Process");
  await input.dispatchEvent("compositionend");
  await expect(renderedLabel(process)).toHaveText("Process");
  await input.press("Tab");
  await expect(field(page, "Font family")).toBeFocused();
  await expect(renderedLabel(process)).toHaveText("Composed");
  await clickShape(page, process, 2);
  const direct = page.getByRole("dialog", { name: "Edit label" });
  const directInput = direct.getByRole("textbox", { name: "Label" });
  await expect(directInput).toBeFocused();
  await directInput.fill("Discard me");
  await directInput.press("Escape");
  await expect(direct).toHaveCount(0);
  await expect(renderedLabel(process)).toHaveText("Composed");
  await expect(canvas(page)).toBeFocused();
  await canvas(page).press("Enter");
  const original = "Design review\nレビュー 👩🏽‍💻 · مراجعة\n\nInternationalReviewReadiness\n<literal>";
  await directInput.fill(original);
  await directInput.press("Control+Enter");
  await expect(direct).toHaveCount(0);
  await expect(input).toHaveValue(original);
  expect(await renderedLabel(process).locator("tspan").count()).toBeGreaterThan(4);
  expect(await renderedLabel(process).textContent()).toBe(original.replaceAll("\n", ""));
  await expect(process.locator("literal")).toHaveCount(0);
  await expect(process).toHaveAttribute("data-label-fits", "true");
  await enter(field(page, "Font size"), "8");
  await expect(renderedLabel(process)).toHaveAttribute("font-size", "8");
  await enter(field(page, "Font size"), "72");
  await expect(renderedLabel(process)).toHaveAttribute("font-size", "72");
  await expect(process).toHaveAttribute("data-label-fits", "true");
  const grown = Number(await height.inputValue());
  expect(grown).toBeGreaterThan(64);
  await enter(height, "64");
  await expect(inspector(page).getByRole("alert")).toContainText("more space");
  await height.press("Escape");
  await expect(height).toHaveValue(String(grown));
  await enter(field(page, "Font size"), "73");
  await expect(inspector(page).getByRole("alert")).toBeVisible();
  await field(page, "Font size").press("Escape");
  await enter(field(page, "Font size"), "24");
  await enter(width, "250");
  await enter(height, "300");
  await expect(process).toHaveAttribute("data-label-fits", "true");
  await expect(alignment(page).getByRole("button")).toHaveCount(3);
  await expect(alignment(page).getByRole("button").locator("svg")).toHaveCount(3);
  await expect(alignButton(page, "center")).toHaveAttribute("aria-pressed", "true");
  const firstRow = renderedLabel(process).locator("tspan").first();
  const centerX = Number(await firstRow.getAttribute("x"));
  await alignButton(page, "right").press("Space");
  await expect(alignButton(page, "right")).toHaveAttribute("aria-pressed", "true");
  expect(Number(await firstRow.getAttribute("x"))).toBeGreaterThan(centerX);
  await alignButton(page, "left").press("Enter");
  await expect(alignButton(page, "left")).toHaveAttribute("aria-pressed", "true");
  expect(Number(await firstRow.getAttribute("x"))).toBeLessThan(centerX);
  await openInspectorSection(page, "Appearance");
  const fill = field(page, "Fill colour");
  const strokeStyle = field(page, "Stroke style");
  const strokeStyleBox = await strokeStyle.boundingBox();
  await fill.fill("#E0ECFF");
  await expect(inspector(page).getByRole("button", { name: /^(Apply|Cancel)$/ })).toHaveCount(0);
  expect(await strokeStyle.boundingBox()).toEqual(strokeStyleBox);
  await fill.press("Enter");
  await expect(process.locator("rect").first()).toHaveAttribute("fill", "#E0ECFF");
  await enter(field(page, "Fill colour"), "#QQ00FF");
  await expect(inspector(page).getByRole("alert")).toContainText("#RRGGBB");
  await field(page, "Fill colour").press("Escape");
  await expect(process.locator("rect").first()).toHaveAttribute("fill", "#E0ECFF");
  const strokeWidth = field(page, "Stroke width");
  await strokeWidth.fill("2");
  await expect(inspector(page).getByRole("button", { name: /^(Apply|Cancel)$/ })).toHaveCount(0);
  await strokeWidth.press("Tab");
  await expect(strokeStyle).toBeFocused();
  await expect(process.locator("rect").first()).toHaveAttribute("stroke-width", "2");
  const labelBox = await renderedLabel(process).boundingBox();
  const shapeBox = await process.boundingBox();
  expect(labelBox!.x).toBeGreaterThanOrEqual(shapeBox!.x);
  expect(labelBox!.y + labelBox!.height).toBeLessThanOrEqual(shapeBox!.y + shapeBox!.height);
  console.log(`${info.project.name}: fitted 24-unit label, ${await renderedLabel(process).locator("tspan").count()} lines, ${labelBox!.width.toFixed(2)} × ${labelBox!.height.toFixed(2)} CSS px at 100%`);
  await expect(height).toHaveValue("300");
  const handle = await page.locator("[data-resize='s']").boundingBox();
  const x = handle!.x + handle!.width / 2, y = handle!.y + handle!.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y - 240, { steps: 6 });
  await expect(page.locator(".canvas-notice")).toContainText("more space");
  await expect(process).toHaveAttribute("data-label-fits", "true");
  await page.mouse.up();
  await expect(height).toHaveValue("300");
  if (info.project.name === "chrome") {
    await page.screenshot({ path: info.outputPath("node-properties.png") });
    await page.getByRole("button", { name: "Fit diagram" }).click();
    await page.screenshot({ path: info.outputPath("multiline-fit.png") });
  }
  await enter(field(page, "Stroke colour"), "#344D69");
  await expect(process.locator("rect").first()).toHaveAttribute("stroke", "#344D69");
  await expect(page.getByText("Saved locally", { exact: true })).toBeVisible();
  await page.reload();
  await expect(process).toBeVisible();
  await select(page, process);
  await openInspectorSection(page, "Appearance");
  await openInspectorSection(page, "Position & size");
  for (const [name, value] of [["Label", original], ["Fill colour", "#E0ECFF"], ["Stroke colour", "#344D69"],
    ["Font size", "24"], ["Width", "250"], ["Height", "300"]]) {
    await expect(field(page, name)).toHaveValue(value);
  }
  await expect(alignButton(page, "left")).toHaveAttribute("aria-pressed", "true");
});

test("CL-10 and CI-17 styles a connected flowchart and edits mixed values and edge properties", async ({ page }, info) => {
  test.setTimeout(60_000);
  await open(page, "Release approval flow", "flowchart");
  const start = await insert(page, "Start / End", "flow.terminator", 95, 230);
  await label(page, "Submit release");
  const review = await insert(page, "Decision", "flow.decision", 390, 210);
  await label(page, "Checks pass?");
  const ship = await insert(page, "Process", "flow.process", 705, 225);
  await label(page, "Publish release");
  const fix = await insert(page, "Document", "flow.document", 400, 495);
  await label(page, "Review findings");
  await alignButton(page, "left").press("Enter");
  await openInspectorSection(page, "Appearance");
  await enter(field(page, "Fill colour"), "#FFE8D1");
  await select(page, ship);
  await enter(field(page, "Fill colour"), "#D6F5EC");
  await clickShape(page, ship);
  await page.keyboard.down("Shift");
  await clickShape(page, fix);
  await page.keyboard.up("Shift");
  await expect(inspector(page).getByRole("heading", { name: "Multiple objects" })).toBeVisible();
  await expect(field(page, "Fill colour")).toHaveAttribute("placeholder", "Mixed");
  await expect(field(page, "Label")).toHaveCount(0);
  await expect(alignment(page)).toHaveAccessibleDescription("Mixed alignment");
  await expect(alignment(page).getByRole("button", { pressed: true })).toHaveCount(0);
  if (info.project.name === "chrome") await page.screenshot({ path: info.outputPath("mixed-values.png") });
  await alignButton(page, "right").press("Enter");
  await expect(alignButton(page, "right")).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Undo", exact: true }).press("Enter");
  await expect(alignment(page)).toHaveAccessibleDescription("Mixed alignment");
  await enter(field(page, "Stroke colour"), "#334155");
  await expect(ship.locator("rect")).toHaveAttribute("stroke", "#334155");
  await expect(fix.locator("path")).toHaveAttribute("stroke", "#334155");
  await expect(ship.locator("rect")).toHaveAttribute("fill", "#D6F5EC");
  await expect(fix.locator("path")).toHaveAttribute("fill", "#FFE8D1");
  await expect(start.locator("rect")).not.toHaveAttribute("stroke", "#334155");

  const bold = inspector(page).getByRole("button", { name: "Bold", exact: true });
  await select(page, ship);
  await bold.press("Space");
  await expect(renderedLabel(ship)).toHaveAttribute("font-weight", "bold");
  await clickShape(page, ship);
  await page.keyboard.down("Shift");
  await clickShape(page, fix);
  await page.keyboard.up("Shift");
  await expect(bold).toHaveAttribute("aria-pressed", "mixed");
  await bold.click();
  await expect(bold).toHaveAttribute("aria-pressed", "true");
  await expect(renderedLabel(fix)).toHaveAttribute("font-weight", "bold");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(bold).toHaveAttribute("aria-pressed", "mixed");
  await expect(renderedLabel(fix)).not.toHaveAttribute("font-weight", "bold");
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect(renderedLabel(fix)).toHaveAttribute("font-weight", "bold");

  await link(page, start, review);
  const yes = await link(page, review, ship);
  const connector = inspector(page).getByRole("region", { name: "Connector", exact: true });
  await expect(connector.getByRole("button", { name: "Reconnect source" })).toBeVisible();
  await expect(connector.getByRole("button", { name: "Reconnect target" })).toBeVisible();
  await expect(field(page, "Connector route")).toBeVisible();
  await expect(field(page, "Font size")).toBeHidden();
  await openInspectorSection(page, "Connector label");
  await expect(field(page, "Font size")).toBeVisible();
  await inspectorSummary(page, "Connector label").click();
  await expect(field(page, "Font size")).toBeHidden();
  await label(page, "Approved");
  await openInspectorSection(page, "Appearance");
  await enter(field(page, "Stroke colour"), "#166534");
  await enter(field(page, "Stroke width"), "3");
  await field(page, "Arrow direction").selectOption("both");
  await field(page, "Stroke style").selectOption("dashed");
  const edgeId = await yes.getAttribute("data-edge-id");
  const edge = page.locator(`.connection-line[data-edge-id="${edgeId}"]`);
  const tuple = [await edge.getAttribute("data-source"), await edge.getAttribute("data-target")];
  await field(page, "Connector route").selectOption("straight");
  await expect(edge).toHaveAttribute("data-route", "straight");
  await expect(edge).toHaveAttribute("stroke-dasharray", "12 9");
  await expect(edge).toHaveAttribute("stroke", "#166534");
  await expect(page.locator(`[data-edge-arrow="${edgeId}"]`)).toHaveCount(2);
  await field(page, "Connector route").selectOption("orthogonal");
  await expect(edge).toHaveAttribute("data-route", "orthogonal");
  expect([await edge.getAttribute("data-source"), await edge.getAttribute("data-target")]).toEqual(tuple);
  await expect(page.locator(".diagram-edge-label").filter({ hasText: "Approved" })).toBeVisible();
  if (info.project.name === "chrome") await page.screenshot({ path: info.outputPath("edge-properties.png") });
  await link(page, review, fix, "bottom", "top");
  await label(page, "Needs review");
  await enter(field(page, "Stroke colour"), "#9A3412");
  const branch = page.locator(".connection-line[data-selected='true']");
  await expect(branch).toHaveAttribute("stroke", "#9A3412");
  const undo = page.getByRole("button", { name: "Undo", exact: true });
  const redo = page.getByRole("button", { name: "Redo", exact: true });
  await undo.click();
  await expect(branch).not.toHaveAttribute("stroke", "#9A3412");
  await expect(page.locator(".diagram-edge-label").filter({ hasText: "Needs review" })).toBeVisible();
  await redo.click();
  await expect(branch).toHaveAttribute("stroke", "#9A3412");
  await select(page, start);
  await openInspectorSection(page, "Position & size");
  await enter(field(page, "X"), "-140");
  const fit = page.getByRole("button", { name: "Fit diagram", exact: true });
  await fit.click();
  const bounds = (await canvas(page).boundingBox())!;
  const ink = page.locator(".diagram-node,.diagram-edge-label,[data-edge-arrow]");
  expect(await ink.count()).toBeGreaterThan(7);
  await expect.poll(() => ink.evaluateAll((items, { x, y, width, height }) => items.every((item) => {
    const box = item.getBoundingClientRect();
    return box.left >= x && box.top >= y && box.right <= x + width && box.bottom <= y + height;
  }), bounds)).toBe(true);
  await enter(field(page, "X"), "-100000");
  await fit.click();
  await expect(page.getByLabel("Zoom level")).toHaveText("25%");
  await expect(page.locator(".canvas-notice")).toContainText("cannot fit at the minimum zoom");
  await undo.click();
  await expect(field(page, "X")).toHaveValue("-140");
  await fit.click();
  await expect(page.locator(".canvas-notice")).toHaveCount(0);
  await clickShape(page, start);
  await page.keyboard.down("Shift");
  await clickShape(page, review);
  await page.keyboard.up("Shift");
  await expect(page.locator(".editor-status")).toContainText("2 selected");
  const edgeToReview = page.locator(`.connection-line[data-source="${await nodeId(start)}"][data-target="${await nodeId(review)}"]`);
  const originalRoute = await edgeToReview.getAttribute("points");
  const beforeStart = (await start.boundingBox())!, beforeReview = (await review.boundingBox())!;
  const x = beforeStart.x + beforeStart.width / 2, y = beforeStart.y + beforeStart.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 30, y + 35, { steps: 5 });
  await page.mouse.up();
  const afterStart = (await start.boundingBox())!, afterReview = (await review.boundingBox())!;
  expect(afterStart.x - beforeStart.x).toBeCloseTo(30, 2);
  expect(afterStart.y - beforeStart.y).toBeCloseTo(35, 2);
  expect(afterReview.x - beforeReview.x).toBeCloseTo(afterStart.x - beforeStart.x, 2);
  expect(afterReview.y - beforeReview.y).toBeCloseTo(afterStart.y - beforeStart.y, 2);
  await expect(edgeToReview).not.toHaveAttribute("points", originalRoute!);
  await undo.click();
  await expect(edgeToReview).toHaveAttribute("points", originalRoute!);
  await canvas(page).press("Escape");
  if (info.project.name === "chrome") await page.screenshot({ path: info.outputPath("styled-flowchart.png") });
});

test("CL-14/15 styles architecture statuses and a boundary without replacing custom paint", async ({ page }, info) => {
  await open(page, "Service platform", "architecture");
  const frame = await insert(page, "Boundary", "general.boundary", 70, 135);
  await enter(field(page, "Width"), "820");
  await enter(field(page, "Height"), "490");
  await label(page, "Production services\nCustomer platform", "Boundary title");
  await openInspectorSection(page, "Appearance");
  await enter(field(page, "Fill colour"), "#DDE7FF");
  await enter(field(page, "Fill opacity"), "0.54");
  await expect(frame.locator("rect")).toHaveAttribute("fill-opacity", "0.54");
  await expect(page.locator(`[data-frame-id="${await nodeId(frame)}"] .frame-title tspan`)).toHaveCount(2);
  await expect(field(page, "Status")).toHaveCount(0);
  if (info.project.name === "chrome") await page.screenshot({ path: info.outputPath("boundary-properties.png") });

  const web = await insert(page, "Website", "arch.website", 135, 290);
  await label(page, "Customer portal");
  const api = await insert(page, "API", "arch.api", 412, 279);
  await label(page, "Orders API");
  const data = await insert(page, "Database", "arch.database", 665, 430);
  await label(page, "Orders database");
  const user = await insert(page, "User", "arch.user", 130, 465);
  await label(page, "Customers");
  const examples = [[web, "completed", "#15803D"], [api, "in_progress", "#D97706"], [data, "pending", "#DC2626"]] as const;
  for (const [node, state, color] of examples) {
    await select(page, node);
    await enter(field(page, "Fill colour"), "#1E293B");
    await enter(field(page, "Text colour"), "#F8FAFC");
    await field(page, "Status").selectOption(state);
    await expect(node.locator(`[data-status="${state}"] circle`)).toHaveAttribute("fill", color);
    await expect(node.locator(`[data-status="${state}"] rect`)).toHaveAttribute("fill", "#FFFFFF");
    await expect(node.locator(":scope > rect")).toHaveAttribute("fill", "#1E293B");
    await expect(node).toHaveAttribute("data-label-fits", "true");
  }
  await expect(user.locator("[data-status]")).toHaveCount(0);
  await select(page, user);
  await expect(field(page, "Status")).toHaveValue("not_specified");
  await field(page, "Status").selectOption("completed");
  await expect(user.locator("[data-status] text")).toHaveText("Completed");
  await field(page, "Status").selectOption("not_specified");
  await expect(user.locator("[data-status]")).toHaveCount(0);
  await select(page, data);
  await field(page, "Status").selectOption("not_specified");
  await expect(data.locator("[data-status]")).toHaveCount(0);
  await expect(data.locator(":scope > rect")).toHaveAttribute("fill", "#1E293B");
  await field(page, "Status").selectOption("pending");
  await expect(data.locator("[data-status='pending'] text")).toHaveText("Pending");
  if (info.project.name === "chrome") {
    await canvas(page).evaluate((element) => { element.style.filter = "grayscale(1)"; });
    await expect(web.locator("[data-status] text")).toHaveText("Completed");
    await expect(api.locator("[data-status] text")).toHaveText("In progress");
    await page.screenshot({ path: info.outputPath("architecture-statuses-grayscale.png") });
    await canvas(page).evaluate((element) => { element.style.removeProperty("filter"); });
    await page.screenshot({ path: info.outputPath("architecture-statuses.png") });
  }
  await link(page, user, web, "top", "bottom");
  await label(page, "HTTPS");
  await link(page, web, api);
  await label(page, "Order requests");
  await link(page, api, data, "right", "top");
  await label(page, "Order data");
  await canvas(page).press("Escape");
  if (info.project.name === "chrome") await page.screenshot({ path: info.outputPath("styled-architecture.png") });
  await expect(page.getByText("Saved locally", { exact: true })).toBeVisible();
  await page.reload();
  for (const [node, state, words] of [[web, "completed", "Completed"], [api, "in_progress", "In progress"],
    [data, "pending", "Pending"], [user, "not_specified", ""]] as const) {
    await select(page, node);
    await expect(field(page, "Status")).toHaveValue(state);
    if (words) await expect(node.locator("[data-status] text")).toHaveText(words);
    else await expect(node.locator("[data-status]")).toHaveCount(0);
  }
  await page.getByRole("button", { name: "Duplicate diagram Service platform" }).click();
  await page.getByRole("dialog", { name: "Duplicate diagram" }).getByRole("button", { name: "Duplicate diagram", exact: true }).click();
  await expect(page.getByText("Independent copy created in the diagram library.")).toBeVisible();
  await page.getByRole("link", { name: "Back to diagram library" }).click();
  await page.getByRole("link", { name: "Service platform (copy)", exact: true }).click();
  for (const [node, state, words] of [[web, "completed", "Completed"], [api, "in_progress", "In progress"],
    [data, "pending", "Pending"], [user, "not_specified", ""]] as const) {
    await select(page, node);
    await expect(field(page, "Status")).toHaveValue(state);
    if (words) await expect(node.locator("[data-status] text")).toHaveText(words);
    else await expect(node.locator("[data-status]")).toHaveCount(0);
  }
});
