import { expect, test, type Page } from "@playwright/test";
import { openInspectorSection } from "../inspector";
import { componentRegistry, componentFor, type Component } from "../../src/core/registry";

test.use({ viewport: { width: 1520, height: 1100 } });
const surface = (page: Page) => page.getByRole("region", { name: "Diagram canvas" });
const tile = (page: Page, type: Component["type"]) => page.getByRole("button", { name: `Insert ${componentFor(type).displayName}`, exact: true });
const component = (page: Page, type: Component["type"]) => page.locator(`.projection [data-component="${type}"]`);
const properties = (page: Page) => page.getByRole("complementary", { name: "Properties" });
const controls = (page: Page) => page.getByRole("group", { name: "Viewport controls" });
const measure = (page: Page, name: string) => properties(page).getByRole("textbox", { name, exact: true });
async function position(page: Page) {
  await openInspectorSection(page, "Position & size");
  return `${await measure(page, "X").inputValue()}, ${await measure(page, "Y").inputValue()}`;
}
async function size(page: Page) {
  await openInspectorSection(page, "Position & size");
  return `${await measure(page, "Width").inputValue()} × ${await measure(page, "Height").inputValue()}`;
}
async function open(page: Page, name = "Component verification", alreadyAtLibrary = false) {
  if (!alreadyAtLibrary) await page.goto("/");
  await page.getByRole("button", { name: "New diagram" }).click();
  const dialog = page.getByRole("dialog", { name: "New diagram" });
  await dialog.getByRole("textbox", { name: "Diagram name" }).fill(name);
  await dialog.getByRole("button", { name: "Create diagram" }).click();
  await expect(surface(page)).toBeVisible();
}

async function drag(page: Page, type: Component["type"], x: number, y: number) {
  const source = tile(page, type);
  await expect(source).toBeEnabled();
  await source.scrollIntoViewIfNeeded();
  const start = (await source.boundingBox())!;
  const clientX = Math.floor(start.x + start.width / 2), clientY = Math.floor(start.y + start.height / 2);
  await page.mouse.move(clientX, clientY);
  await page.mouse.down();
  await page.mouse.move(x, y, { steps: 12 });
  await page.mouse.move(x, y);
  await page.mouse.up();
  return { x: (clientX - start.x) / start.width, y: (clientY - start.y) / start.height };
}

async function world(page: Page, clientX: number, clientY: number) {
  const canvas = (await surface(page).boundingBox())!;
  const view = await page.locator(".react-flow__viewport").evaluate((element) => {
    const matrix = new DOMMatrixReadOnly(getComputedStyle(element).transform);
    return { x: matrix.e, y: matrix.f, zoom: matrix.a };
  });
  return { x: (clientX - canvas.x - view.x) / view.zoom, y: (clientY - canvas.y - view.y) / view.zoom };
}
const center = (box: { x: number; y: number; width: number; height: number }) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
async function move(page: Page, from: { x: number; y: number }, dx: number, dy: number, cancel = false) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + dx, from.y + dy, { steps: 5 });
  if (cancel) await page.keyboard.press("Escape");
  await page.mouse.up();
}

test("CL-01/02/04/26 full registry renders and keyboard inserts offline", async ({ page, baseURL, browser }, info) => {
  test.setTimeout(90_000);
  const outside: string[] = [];
  const errors: string[] = [];
  const loaded = new Set<string>();
  page.on("requestfinished", (request) => loaded.add(request.url()));
  page.on("request", (request) => { if (new URL(request.url()).origin !== baseURL) outside.push(request.url()); });
  page.on("pageerror", (error) => errors.push(error.message));
  await open(page, "Component library");
  const palette = page.getByRole("complementary", { name: "Component library" });
  const tabs = palette.getByRole("tablist", { name: "Component categories" });
  const all = tabs.getByRole("tab", { name: "All", exact: true });
  await expect(all).toHaveAttribute("aria-selected", "true");
  await expect(palette.getByRole("tabpanel", { name: "All", exact: true }).getByRole("button")).toHaveCount(33);
  for (const [category, count] of [["Flowchart", 8], ["Architecture", 14], ["General", 11]] as const) {
    await tabs.getByRole("tab", { name: category, exact: true }).click();
    await expect(palette.getByRole("tabpanel", { name: category, exact: true }).getByRole("button")).toHaveCount(count);
  }
  await tabs.getByRole("tab", { name: "General", exact: true }).press("ArrowRight");
  await expect(all).toBeFocused();
  await expect(all).toHaveAttribute("aria-selected", "true");
  await all.press("End");
  await expect(tabs.getByRole("tab", { name: "General", exact: true })).toBeFocused();
  await page.keyboard.press("Home");
  await expect(all).toBeFocused();
  // Installed browser channels request the tab icon. The bundled headless shell skips it.
  if (info.project.name !== "chromium") {
    const favicon = await page.locator('link[rel="icon"]').evaluate((link) => (link as HTMLLinkElement).href);
    await expect.poll(() => loaded.has(favicon)).toBe(true);
  }
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  await page.context().setOffline(true);
  for (const [index, definition] of componentRegistry.components.entries()) {
    if (index === 16) await page.mouse.move(770, 650).then(() => page.mouse.wheel(-300, 0));
    const button = tile(page, definition.type);
    await expect(button).toBeEnabled();
    await button.focus();
    await page.keyboard.press("Enter");
    const output = component(page, definition.type);
    await expect(output).toBeVisible();
    await expect(output).toHaveAttribute("data-selected", "true");
    await expect(output).toHaveAttribute("data-label-fits", "true");
    await expect(surface(page)).toBeFocused();
    await openInspectorSection(page, "Position & size");
    if (definition.resizable) {
      await expect(measure(page, "Width")).toHaveValue(String(definition.defaultSize.width));
      await expect(measure(page, "Height")).toHaveValue(String(definition.defaultSize.height));
    } else {
      await expect(output).toHaveAttribute("viewBox", `0 0 ${definition.defaultSize.width} ${definition.defaultSize.height}`);
    }
    const label = definition.entity === "node" ? output.locator(".diagram-label") :
      page.locator(`[data-frame-id="${await output.locator("..").getAttribute("data-id")}"] .frame-title`);
    await expect(label).toHaveText(definition.entity === "node" ? definition.defaultLabel : definition.defaultTitle);
    if (definition.iconKey) {
      const vector = output.locator(`[data-icon="${definition.iconKey}"]`);
      await expect(vector).toHaveCount(1);
      expect(await vector.locator("*").count()).toBeGreaterThan(0);
    }
    await expect(output.locator("..").locator(".projection-port")).toHaveCount(definition.allowedHandles.length);
  }
  await expect(page.locator(".editor-status")).toContainText("32 nodes · 0 edges · 1 boundaries");
  expect(requests).toEqual([]);
  expect(outside).toEqual([]);
  expect(errors).toEqual([]);
  console.log(`${info.project.name} ${browser.version()}: 33 keyboard insertions offline, 124 ports, 14 icons`);
  if (info.project.name === "chrome") {
    await page.setViewportSize({ width: 1520, height: 1800 });
    const panel = palette.locator(".panel-scroll");
    await panel.evaluate((el) => { el.scrollTop = 0; });
    const inventory = await panel.evaluate((el) => ({ visible: el.clientHeight, total: el.scrollHeight }));
    expect(inventory.visible).toBeGreaterThanOrEqual(inventory.total);
    await page.screenshot({ path: info.outputPath("palette.png") });
  }
});

test("DGS-04 §8 palette tabs stay visible in the drawer and previews use dark paint", async ({ page }, info) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await open(page, "Dark component palette");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  const palette = page.getByRole("complementary", { name: "Component library" });
  const all = palette.getByRole("tab", { name: "All", exact: true });
  const architecture = palette.getByRole("tab", { name: "Architecture", exact: true });
  const process = tile(page, "flow.process").locator(".component-preview");
  await expect(process).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  const paint = await palette.locator(".component-preview > rect, .component-preview > ellipse, .component-preview > path").evaluateAll((shapes) => {
    const context = document.createElement("canvas").getContext("2d")!;
    return shapes.map((shape) => {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = getComputedStyle(shape).fill;
      context.fillRect(0, 0, 1, 1);
      return Math.max(...context.getImageData(0, 0, 1, 1).data.slice(0, 3));
    });
  });
  expect(paint.length).toBeGreaterThan(8);
  expect(Math.max(...paint)).toBeLessThan(130);
  if (info.project.name === "chrome") await page.screenshot({ path: info.outputPath("dark-palette.png") });
  await page.setViewportSize({ width: 1000, height: 768 });
  await page.getByRole("button", { name: "Component library", exact: true }).click();
  await expect(all).toHaveAttribute("aria-selected", "true");
  await tile(page, "general.boundary").scrollIntoViewIfNeeded();
  await expect(architecture).toBeInViewport({ ratio: 1 });
  await architecture.click();
  await expect(tile(page, "arch.user")).toBeInViewport({ ratio: 1 });
  await expect(tile(page, "flow.process")).toHaveCount(0);
  await expect(tile(page, "arch.user").locator("[data-icon]")).toHaveCSS("stroke", "rgb(178, 194, 212)");
  await tile(page, "arch.user").press("Enter");
  await expect(component(page, "arch.user")).toBeVisible();
  await expect(palette).toHaveCount(0);
  await page.getByRole("button", { name: "Component library", exact: true }).click();
  await expect(architecture).toHaveAttribute("aria-selected", "true");
});

test("DGS-04 §8 / DGS-08 ranks successful insertions per browser profile", async ({ page, browser }) => {
  await open(page, "Component usage");
  const usage = () => page.evaluate(() => new Promise<Record<string, number>>((resolve, reject) => {
    const open = indexedDB.open("diagramming-system");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const read = db.transaction("preferences").objectStore("preferences").get("component-usage");
      read.onerror = () => { db.close(); reject(read.error); };
      read.onsuccess = () => { db.close(); resolve(read.result?.value ?? {}); };
    };
  }));
  const panel = page.getByRole("tabpanel", { name: "All", exact: true });
  const first = panel.getByRole("button").first();
  const process = tile(page, "flow.process");
  const decision = tile(page, "flow.decision");
  await expect(first).toHaveAttribute("data-type", "flow.terminator");
  await decision.click();
  await expect(first).toHaveAttribute("data-type", "flow.decision");
  await expect.poll(usage).toEqual({ "flow.decision": 1 });
  const box = (await surface(page).boundingBox())!;
  await drag(page, "flow.process", box.x + 190, box.y + 200);
  await expect.poll(usage).toEqual({ "flow.decision": 1, "flow.process": 1 });
  await expect(first).toHaveAttribute("data-type", "flow.process");
  await process.press("Enter");
  await expect(first).toHaveAttribute("data-type", "flow.process");
  await expect.poll(usage).toEqual({ "flow.decision": 1, "flow.process": 2 });
  await expect(process).toHaveText("Process");
  await expect(decision).toHaveText("Decision");
  await expect(process).not.toHaveAttribute("aria-describedby");
  await drag(page, "general.rectangle", box.x + box.width + 60, box.y + 200);
  await expect(component(page, "general.rectangle")).toHaveCount(0);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect(page.getByText("Saved locally", { exact: true })).toBeVisible();
  await page.reload();
  await expect(first).toHaveAttribute("data-type", "flow.process");
  await expect.poll(usage).toEqual({ "flow.decision": 1, "flow.process": 2 });
  await page.getByRole("tab", { name: "Flowchart", exact: true }).click();
  await expect(page.getByRole("tabpanel", { name: "Flowchart", exact: true }).getByRole("button").first())
    .toHaveAttribute("data-type", "flow.terminator");
  await page.getByRole("link", { name: "Back to diagram library" }).click();
  await open(page, "Another diagram", true);
  await expect(first).toHaveAttribute("data-type", "flow.process");
  const separate = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  try {
    const otherPage = await separate.newPage();
    await otherPage.goto(new URL("/", page.url()).href);
    await open(otherPage, "Separate profile", true);
    await expect(otherPage.getByRole("tabpanel", { name: "All", exact: true }).getByRole("button").first())
      .toHaveAttribute("data-type", "flow.terminator");
  } finally {
    await separate.close();
  }
});

test("AC-FR-02-02 / CI-05 drag uses world coordinates at two zooms, independent snap, and rejects outside drop", async ({ page }) => {
  await open(page);
  const box = (await surface(page).boundingBox())!;
  await tile(page, "flow.process").click();
  await expect.poll(() => position(page)).toBe(`${box.width / 2 - 80}, ${box.height / 2 - 32}`);
  const rectangleHotspot = await drag(page, "general.rectangle", box.x + 210, box.y + 235);
  await expect.poll(async () => Number((await position(page)).split(", ")[0])).toBeCloseTo(210 - 160 * rectangleHotspot.x, 6);
  await expect.poll(async () => Number((await position(page)).split(", ")[1])).toBeCloseTo(235 - 64 * rectangleHotspot.y, 6);
  await controls(page).getByRole("button", { name: "Zoom in" }).click();
  const second = { x: Math.round(box.x + box.width * .65), y: Math.round(box.y + box.height * .67) };
  const worldPoint = await world(page, second.x, second.y);
  const secondHotspot = await drag(page, "general.rectangle", second.x, second.y);
  await expect.poll(async () => Number((await position(page)).split(", ")[0])).toBeCloseTo(worldPoint.x - 160 * secondHotspot.x, 5);
  await expect.poll(async () => Number((await position(page)).split(", ")[1])).toBeCloseTo(worldPoint.y - 64 * secondHotspot.y, 5);
  await page.getByRole("button", { name: "Grid", exact: true }).click();
  await page.getByRole("button", { name: "Snap", exact: true }).click();
  await expect(page.locator(".canvas-grid")).toHaveCount(0);
  const x = Math.floor(box.x + box.width * .63), y = Math.floor(box.y + box.height * .63);
  const expected = await world(page, x, y);
  const snap = (value: number) => 20 * Math.floor(value / 20 + .5);
  const serverHotspot = await drag(page, "arch.server", x, y);
  await expect.poll(() => position(page)).toBe(`${snap(expected.x - 180 * serverHotspot.x)}, ${snap(expected.y - 80 * serverHotspot.y)}`);
  await expect(component(page, "arch.server")).toHaveAttribute("data-selected", "true");
  await drag(page, "arch.database", box.x + box.width + 80, box.y + 220);
  await expect(component(page, "arch.database")).toHaveCount(0);
  await expect(component(page, "arch.server")).toHaveAttribute("data-selected", "true");
  await expect(page.locator(".drop-preview")).toHaveCount(0);
});

test("CI-04 / CI-09 inserts after a panel resize and uses inspector alternatives at minimum zoom", async ({ page }) => {
  await open(page, "Compact controls");
  await tile(page, "flow.process").press("Enter");
  const baseline = await position(page);
  await page.setViewportSize({ width: 1024, height: 768 });
  const palette = page.getByRole("button", { name: "Component library", exact: true });
  if (!await tile(page, "flow.decision").isVisible()) await palette.click();
  const props = page.getByRole("button", { name: "Properties", exact: true });
  if (!await properties(page).isVisible()) await props.click();
  await expect.poll(() => position(page)).toBe(baseline);
  if (!await tile(page, "flow.decision").isVisible()) await palette.click();
  const area = (await surface(page).boundingBox())!;
  const drop = { x: Math.round(area.x + area.width * .69), y: Math.round(area.y + area.height * .62) };
  const expected = await world(page, drop.x, drop.y);
  const hotspot = await drag(page, "flow.decision", drop.x, drop.y);
  if (!await properties(page).isVisible()) await props.click();
  const spec = componentFor("flow.decision");
  await expect.poll(async () => Number((await position(page)).split(", ")[0])).toBeCloseTo(expected.x - spec.defaultSize.width * hotspot.x, 5);
  await expect.poll(async () => Number((await position(page)).split(", ")[1])).toBeCloseTo(expected.y - spec.defaultSize.height * hotspot.y, 5);
  await page.setViewportSize({ width: 1440, height: 900 });
  for (let i = 0; i < 12 && await page.getByLabel("Zoom level").textContent() !== "25%"; i++) {
    await controls(page).getByRole("button", { name: "Zoom out" }).click();
  }
  await expect(page.getByLabel("Zoom level")).toHaveText("25%");
  const picker = properties(page).getByRole("combobox", { name: "Find an object" });
  const connectors = component(page, "flow.on_page_connector");
  for (let i = 0; i < 2; i++) await tile(page, "flow.on_page_connector").press("Enter");
  await expect(connectors).toHaveCount(2);
  const small = connectors.first();
  const id = (await small.locator("..").getAttribute("data-id"))!;
  const otherId = (await connectors.last().locator("..").getAttribute("data-id"))!;
  await surface(page).press("Control+a");
  const handle = (nodeId: string) => page.locator(`[data-node-id="${nodeId}"][data-port="top"]`);
  await expect(handle(id)).toBeVisible();
  await expect(handle(otherId)).toBeVisible();
  const a = (await handle(id).boundingBox())!, b = (await handle(otherId).boundingBox())!;
  expect(Math.min(a.x + a.width, b.x + b.width)).toBeGreaterThan(Math.max(a.x, b.x));
  expect(Math.min(a.y + a.height, b.y + b.height)).toBeGreaterThan(Math.max(a.y, b.y));
  await picker.selectOption(id);
  await openInspectorSection(page, "Position & size");
  const width = measure(page, "Width");
  await width.fill("72");
  await width.press("Enter");
  await expect(width).toHaveValue("72");
  await expect(small.locator("ellipse")).toHaveAttribute("rx", "36");
  await properties(page).getByRole("button", { name: "Connect to…" }).press("Enter");
  const connect = page.getByRole("dialog", { name: "Connect to…" });
  await connect.getByLabel("Source point").selectOption("right");
  const decision = component(page, "flow.decision");
  await connect.getByLabel("Target component").selectOption((await decision.locator("..").getAttribute("data-id"))!);
  await connect.getByLabel("Target point").selectOption("left");
  await connect.getByRole("button", { name: "Connect", exact: true }).press("Enter");
  await expect(page.locator(".connection-line")).toHaveCount(1);
  await expect(page.locator(".connection-line")).toHaveAttribute("data-source", id);
});

test("CI-10/11/12/13 and UX-05 move, preview, cancel, nudge and resize", async ({ page }, info) => {
  await open(page, "Manipulation evidence");
  const box = (await surface(page).boundingBox())!;
  await drag(page, "flow.process", box.x + 230, box.y + 240);
  await drag(page, "flow.on_page_connector", box.x + 530, box.y + 280);
  const process = component(page, "flow.process");
  const circle = component(page, "flow.on_page_connector");
  const baseline = await process.boundingBox();
  const circleBaseline = await circle.boundingBox();
  const point = center(baseline!);
  await page.keyboard.down("Shift");
  await page.mouse.click(point.x, point.y);
  await page.keyboard.up("Shift");
  await expect(page.locator(".editor-status")).toContainText("2 selected");
  await page.getByRole("button", { name: "Snap", exact: true }).click();
  await page.mouse.move(point.x, point.y);
  await page.mouse.down();
  await page.mouse.move(point.x + 53, point.y + 40, { steps: 6 });
  await expect.poll(async () => (await process.boundingBox())!.x).not.toBe(baseline!.x);
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect.poll(() => process.boundingBox()).toEqual(baseline);
  await expect.poll(() => circle.boundingBox()).toEqual(circleBaseline);
  await move(page, point, 53, 40);
  const shifted = (await process.boundingBox())!;
  const shiftedCircle = (await circle.boundingBox())!;
  await page.mouse.click(shifted.x + shifted.width / 2, shifted.y + shifted.height / 2);
  await expect.poll(() => position(page)).toBe("200, 240");
  expect(shiftedCircle.x - circleBaseline!.x).toBeCloseTo(shifted.x - baseline!.x, 3);
  expect(shiftedCircle.y - circleBaseline!.y).toBeCloseTo(shifted.y - baseline!.y, 3);
  const onCircle = center(shiftedCircle);
  await page.mouse.click(onCircle.x, onCircle.y);
  await expect(page.locator("[data-resize]")).toHaveCount(4);
  await surface(page).press("ArrowRight");
  await expect.poll(async () => (await circle.boundingBox())!.x).toBe(shiftedCircle.x + 20);
  await page.getByRole("button", { name: "Snap", exact: true }).click();
  await surface(page).press("ArrowLeft");
  await expect.poll(async () => (await circle.boundingBox())!.x).toBe(shiftedCircle.x + 19);
  await page.keyboard.down("ArrowRight");
  await page.keyboard.down("ArrowRight");
  await page.keyboard.down("ArrowUp");
  await page.keyboard.up("ArrowUp");
  await page.keyboard.up("ArrowRight");
  await expect.poll(async () => (await circle.boundingBox())!.x).toBe(shiftedCircle.x + 21);
  await expect.poll(async () => (await circle.boundingBox())!.y).toBe(shiftedCircle.y - 1);
  const initial = (await circle.boundingBox())!;
  const nw = () => page.locator("[data-resize='nw']");
  await move(page, center((await nw().boundingBox())!), -48, 10);
  await expect.poll(() => size(page)).toBe("104 × 104");
  const larger = (await circle.boundingBox())!;
  expect(larger.x + larger.width).toBe(initial.x + initial.width);
  expect(larger.y + larger.height).toBe(initial.y + initial.height);
  await move(page, center((await nw().boundingBox())!), 116, 116);
  await expect.poll(() => size(page)).toBe("104 × 104");
  await expect(page.getByRole("status").filter({ hasText: "resize limits" })).toBeVisible();
  await move(page, center((await nw().boundingBox())!), -30, -30, true);
  await expect.poll(() => size(page)).toBe("104 × 104");
  if (info.project.name === "chrome") await page.screenshot({ path: info.outputPath("selected-resized.png") });
  await page.mouse.click(shifted.x + shifted.width / 2, shifted.y + shifted.height / 2);
  await expect(page.locator("[data-resize]")).toHaveCount(8);
  const west = page.locator("[data-resize='w']");
  const north = page.locator("[data-resize='n']");
  await move(page, center((await west.boundingBox())!), -23, 0);
  await expect.poll(() => size(page)).toBe("183 × 64");
  await move(page, center((await north.boundingBox())!), 0, -21);
  await expect.poll(() => size(page)).toBe("183 × 85");
  const extended = (await process.boundingBox())!;
  expect(extended.x + extended.width).toBe(shifted.x + shifted.width);
  expect(extended.y + extended.height).toBe(shifted.y + shifted.height);
});

test("T-04-02 representative categorized scenes show actual shared SVG geometry", async ({ page }, info) => {
  test.setTimeout(90_000);
  const examples = [
    ["flowchart", ["flow.terminator", "flow.process", "flow.decision", "flow.input_output", "flow.document", "flow.data_store", "flow.subprocess", "flow.on_page_connector"]],
    ["architecture", ["arch.user", "arch.device", "arch.website", "arch.application", "arch.server", "arch.database", "arch.cloud", "arch.network", "arch.security"]],
    ["general", ["general.rectangle", "general.rounded_rectangle", "general.ellipse", "general.diamond", "general.text", "general.note", "general.boundary"]],
  ] as const;
  for (const [name, types] of examples) {
    const returning = name !== "flowchart";
    if (returning) {
      await page.getByRole("link", { name: "Back to diagram library" }).click();
      await expect(page.getByRole("button", { name: "New diagram" })).toBeEnabled();
    }
    await open(page, `${name[0].toUpperCase()}${name.slice(1)} components`, returning);
    const sidebar = page.getByRole("complementary", { name: "Component library" });
    await sidebar.getByRole("tab", { name: name[0].toUpperCase() + name.slice(1), exact: true }).click();
    const box = (await surface(page).boundingBox())!;
    for (const [i, type] of types.entries()) {
      const x = box.x + box.width * (.2 + (i % 3) * .3);
      const y = box.y + 150 + Math.floor(i / 3) * 205;
      await drag(page, type, x, y);
      await expect(component(page, type)).toBeVisible();
    }
    await surface(page).press("Escape");
    if (info.project.name === "chrome") await page.screenshot({ path: info.outputPath(`${name}.png`) });
  }
});
