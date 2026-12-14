import { text as streamText } from "node:stream/consumers";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { openInspectorSection } from "../inspector";

test.use({ viewport: { width: 1440, height: 900 } });
type Point = { x: number; y: number };
type Handle = "top" | "right" | "bottom" | "left";
const canvas = (page: Page) => page.getByRole("region", { name: "Diagram canvas" });
const inspector = (page: Page) => page.getByRole("complementary", { name: "Properties" });
const paths = (page: Page) => page.locator(".connection-line");
const status = (page: Page) => page.locator(".canvas-notice");
const node = (page: Page, component: string) => page.locator(`.projection [data-component="${component}"]`);
async function center(locator: Locator) {
  await expect(locator).toBeVisible();
  const box = (await locator.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}
async function pointer(page: Page, { x, y }: Point) { await page.mouse.move(x, y); }
async function readId(locator: Locator) {
  return (await locator.locator("..").locator("..").getAttribute("data-id")) ??
    (await locator.locator("..").getAttribute("data-id"))!;
}
const port = (page: Page, id: string, handle: Handle) => page.locator(`[data-node-id="${id}"][data-port="${handle}"]`);
const reconnect = (page: Page, side: string) => page.locator(`[data-reconnect="${side}"]`);

async function open(page: Page, title: string) {
  await page.goto("/");
  await page.getByRole("button", { name: "New diagram" }).click();
  const dialog = page.getByRole("dialog", { name: "New diagram" });
  await dialog.getByRole("textbox", { name: "Diagram name" }).fill(title);
  await dialog.getByRole("button", { name: "Create diagram" }).click();
  await expect(canvas(page)).toBeVisible();
}

async function insert(page: Page, name: string, type: string, x: number, y: number) {
  const tile = page.getByRole("button", { name: `Insert ${name}`, exact: true });
  await tile.scrollIntoViewIfNeeded();
  const start = await center(tile);
  const box = (await canvas(page).boundingBox())!;
  await pointer(page, start);
  await page.mouse.down();
  await page.mouse.move(box.x + x, box.y + y, { steps: 10 });
  await page.mouse.move(box.x + x, box.y + y);
  await page.mouse.up();
  return node(page, type);
}

async function startLink(page: Page, from: Locator, handle: Handle) {
  const id = await readId(from);
  await pointer(page, await center(from));
  const handlePoint = await center(port(page, id, handle));
  await page.mouse.move(handlePoint.x, handlePoint.y, { steps: 8 });
  await page.mouse.down();
  return id;
}

async function toPort(page: Page, to: Locator, handle: Handle, valid = true) {
  const id = await readId(to);
  const end = await center(port(page, id, handle));
  await pointer(page, end);
  await expect(page.locator(".connection-preview polyline")).toHaveAttribute("data-valid", String(valid));
  await expect(port(page, id, handle)).toHaveAttribute("data-valid", String(valid));
  return id;
}

async function link(page: Page, from: Locator, fromSide: Handle, to: Locator, toSide: Handle) {
  const source = await startLink(page, from, fromSide);
  const target = await toPort(page, to, toSide);
  await page.mouse.up();
  const edge = paths(page).and(page.locator(
    `[data-source="${source}"][data-source-handle="${fromSide}"][data-target="${target}"][data-target-handle="${toSide}"]`,
  ));
  await expect(edge).toHaveCount(1);
  return edge;
}

test("CR-11 / CI-19 connects to boundaries from a port, an outline, and the keyboard", async ({ page }) => {
  await open(page, "Connect a boundary");
  const frame = await insert(page, "Boundary", "general.boundary", 580, 390);
  const outside = await insert(page, "Rectangle", "general.rectangle", 180, 395);
  const frameId = await readId(frame), outsideId = await readId(outside);
  const attached = await link(page, outside, "right", frame, "left");
  const initial = (await attached.getAttribute("points"))!;
  const picker = inspector(page).getByLabel("Find an object");
  await picker.selectOption(frameId);
  await openInspectorSection(page, "Position & size");
  const height = inspector(page).getByLabel("Height", { exact: true });
  await height.fill("260");
  await height.press("Enter");
  await expect(attached).not.toHaveAttribute("points", initial);

  await inspector(page).getByRole("button", { name: "Connect to…" }).press("Enter");
  const dialog = page.getByRole("dialog", { name: "Connect to…" });
  await dialog.getByLabel("Target component").selectOption(outsideId);
  await dialog.getByRole("button", { name: "Connect", exact: true }).press("Enter");
  await expect(paths(page).and(page.locator(`[data-source="${frameId}"][data-target="${outsideId}"]`))).toBeVisible();

  await page.getByRole("button", { name: "Insert Line Arrow", exact: true }).press("Enter");
  const free = paths(page).and(page.locator("[data-selected='true']"));
  const freeId = (await free.getAttribute("data-edge-id"))!;
  const target = await center(reconnect(page, "target"));
  const box = (await frame.boundingBox())!;
  await pointer(page, target);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * .72, box.y, { steps: 8 });
  await expect(page.locator("[data-outline-snap]")).toBeVisible();
  await page.mouse.up();
  const manual = paths(page).and(page.locator(`[data-edge-id="${freeId}"]`));
  await expect(manual).toHaveAttribute("data-target", frameId);
  await expect(manual).toHaveAttribute("data-target-handle", "top");
  await expect(page.getByText("Saved locally", { exact: true })).toBeVisible();
  await page.reload();
  await expect(manual).toHaveAttribute("data-target", frameId);
  await expect(paths(page)).toHaveCount(3);

  await picker.selectOption(frameId);
  await canvas(page).press("Delete");
  await expect(frame).toHaveCount(0);
  await expect(paths(page)).toHaveCount(0);
  await expect(outside).toBeVisible();
  await page.getByRole("button", { name: "Undo", exact: true }).press("Enter");
  await expect(paths(page)).toHaveCount(3);
});

test("CR-10 / CI-19 places line arrows freely and attaches away from the center handles", async ({ page }) => {
  await open(page, "Manual outline arrow");
  const left = await insert(page, "Rectangle", "general.rectangle", 185, 250);
  const right = await insert(page, "Process", "flow.process", 600, 250);
  const sourceId = await readId(left), targetId = await readId(right);
  await page.getByRole("button", { name: "Insert Double-headed Line Arrow", exact: true }).press("Enter");
  const edge = paths(page);
  const edgeId = (await edge.getAttribute("data-edge-id"))!;
  await expect(edge).toHaveAttribute("data-selected", "true");
  await expect(page.locator(`[data-edge-arrow="${edgeId}"]`)).toHaveCount(2);
  await expect(edge).not.toHaveAttribute("data-source");
  await expect(edge).not.toHaveAttribute("data-target");

  const start = await center(reconnect(page, "source"));
  const end = await center(reconnect(page, "target"));
  const oldPoints = (await edge.getAttribute("points"))!;
  await move(page, { x: (start.x + end.x) / 2, y: start.y }, 0, 55);
  await expect(edge).not.toHaveAttribute("points", oldPoints);

  async function place(side: "source" | "target", point: Point, snap: boolean) {
    await pointer(page, await center(reconnect(page, side)));
    await page.mouse.down();
    await page.mouse.move(point.x, point.y, { steps: 8 });
    await expect(page.locator(".connection-preview polyline")).toHaveAttribute("data-valid", "true");
    if (snap) await expect(page.locator("[data-outline-snap]")).toBeVisible();
    await page.mouse.up();
  }
  const first = (await left.boundingBox())!, second = (await right.boundingBox())!;
  await place("source", { x: first.x + first.width, y: first.y + first.height / 4 }, true);
  await expect(edge).toHaveAttribute("data-source", sourceId);
  await expect(edge).not.toHaveAttribute("data-target");
  await place("target", { x: second.x, y: second.y + second.height * .75 }, true);
  await expect(edge).toHaveAttribute("data-target", targetId);
  const attached = (await edge.getAttribute("points"))!;
  await expect(page.getByText("Saved locally", { exact: true })).toBeVisible();
  await page.reload();
  await expect(edge).toHaveAttribute("points", attached);

  await inspector(page).getByLabel("Find an object").selectOption(edgeId);
  const board = (await canvas(page).boundingBox())!;
  await place("target", { x: board.x + 500, y: board.y + 475 }, false);
  await expect(edge).not.toHaveAttribute("data-target");
  await page.getByRole("button", { name: "Export", exact: true }).press("Enter");
  const exportDialog = page.getByRole("dialog", { name: "Export diagram" });
  for (const format of ["json", "svg"] as const) {
    await exportDialog.getByLabel("Format").selectOption(format);
    const [file] = await Promise.all([page.waitForEvent("download"), exportDialog.getByRole("button", { name: "Download", exact: true }).click()]);
    const contents = await streamText((await file.createReadStream())!);
    if (format === "json") expect(JSON.parse(contents).document.edges[0]).toMatchObject({ manual: true, arrows: "both",
      source: { nodeId: sourceId, handleId: "right", offset: expect.any(Number) },
      target: { nodeId: null, point: { x: expect.any(Number), y: expect.any(Number) } } });
    else {
      expect(contents).toContain("<polyline ");
      expect(contents.match(/<polygon /g)).toHaveLength(2);
    }
  }
  await exportDialog.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByRole("button", { name: "Undo", exact: true }).press("Enter");
  await expect(edge).toHaveAttribute("data-target", targetId);

  await inspector(page).getByRole("button", { name: "Reconnect target" }).press("Enter");
  const dialog = page.getByRole("dialog", { name: "Reconnect target" });
  const position = dialog.getByLabel("Position along side (%)");
  await expect(position).toBeVisible();
  expect(Number(await position.inputValue())).toBeCloseTo(75, -1);
  await position.fill("30.5");
  await dialog.getByRole("button", { name: "Reconnect", exact: true }).press("Enter");
  await expect(dialog).toHaveCount(0);
  await expect(edge).not.toHaveAttribute("points", attached);
  await expect(edge).toHaveAttribute("data-target", targetId);

  await page.getByRole("button", { name: "Insert Line Arrow", exact: true }).press("Enter");
  await expect(paths(page)).toHaveCount(2);
  const single = paths(page).and(page.locator("[data-selected='true']"));
  const singleId = await single.getAttribute("data-edge-id");
  await expect(page.locator(`[data-edge-arrow="${singleId}"]`)).toHaveCount(1);
});

test("CR-09 / CI-19, CI-29 adjusts an attached route with pointer and keyboard and resets it", async ({ page }) => {
  await open(page, "Adjust connector route");
  const target = await insert(page, "Rectangle", "general.rectangle", 365, 140);
  const source = await insert(page, "Process", "flow.process", 365, 490);
  await insert(page, "Hexagon", "general.hexagon", 365, 305);
  const edge = await link(page, source, "top", target, "bottom");
  const original = await edge.getAttribute("points");
  const start = await center(page.locator("[data-route-handle]"));
  async function drag() {
    await pointer(page, start);
    await page.mouse.down();
    await page.mouse.move(start.x + 110, start.y + 25, { steps: 4 });
    await expect(edge).not.toHaveAttribute("points", original!);
    const preview = await edge.getAttribute("points");
    await page.keyboard.down("Shift");
    await expect(edge).toHaveAttribute("points", preview!);
    await page.keyboard.up("Shift");
  }
  await drag();
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect(edge).toHaveAttribute("points", original!);

  await drag();
  await page.mouse.up();
  const adjusted = await edge.getAttribute("points");
  await expect(edge).toHaveAttribute("data-source-handle", "top");
  await expect(edge).toHaveAttribute("data-target-handle", "bottom");
  await page.getByRole("button", { name: "Undo", exact: true }).press("Enter");
  await expect(edge).toHaveAttribute("points", original!);
  await page.getByRole("button", { name: "Redo", exact: true }).press("Enter");
  await expect(edge).toHaveAttribute("points", adjusted!);
  await expect(page.getByText("Saved locally", { exact: true })).toBeVisible();
  await page.reload();
  await expect(edge).toHaveAttribute("points", adjusted!);

  await inspector(page).getByLabel("Find an object").selectOption((await edge.getAttribute("data-edge-id"))!);
  await openInspectorSection(page, "Adjust route");
  await inspector(page).getByRole("button", { name: "Move route right" }).press("Enter");
  await expect(edge).not.toHaveAttribute("points", adjusted!);
  await inspector(page).getByRole("button", { name: "Reset route" }).press("Enter");
  await expect(edge).toHaveAttribute("points", original!);
});

async function move(page: Page, from: Point, dx: number, dy: number) {
  await pointer(page, from);
  await page.mouse.down();
  await page.mouse.move(from.x + dx, from.y + dy, { steps: 8 });
  await page.mouse.up();
}
const points = async (edge: Locator) => (await edge.getAttribute("points"))!.split(" ").map((pair) => pair.split(",").map(Number));

test("CR-12 / CI-21 Shift snaps a manually placed arrow vertically without moving either component", async ({ page }) => {
  await open(page, "Snap the connector endpoint");
  const upper = await insert(page, "Rectangle", "general.rectangle", 330, 145);
  const lower = await insert(page, "Process", "flow.process", 350, 455);
  const upperBox = (await upper.boundingBox())!, lowerBox = (await lower.boundingBox())!;
  await page.getByRole("button", { name: "Insert Line Arrow", exact: true }).press("Enter");
  const edge = paths(page);
  await pointer(page, await center(reconnect(page, "source")));
  await page.mouse.down();
  await page.mouse.move(upperBox.x + upperBox.width / 2, upperBox.y + upperBox.height, { steps: 8 });
  await page.mouse.up();
  await expect(edge).toHaveAttribute("data-source", await readId(upper));

  await openInspectorSection(page, "Adjust route");
  await inspector(page).getByRole("button", { name: "Move route right" }).press("Enter");
  const bent = await points(edge);
  expect(bent).toHaveLength(3);
  await pointer(page, await center(reconnect(page, "target")));
  await page.mouse.down();
  await page.mouse.move(lowerBox.x + lowerBox.width / 2, lowerBox.y, { steps: 8 });
  const preview = page.locator(".connection-preview polyline");
  await expect.poll(() => points(preview)).toHaveLength(3);
  await page.keyboard.down("Shift");
  await expect(status(page)).toHaveText("Release to connect vertically.");
  const aligned = await points(preview);
  expect(aligned).toHaveLength(2);
  expect(aligned[0][0]).toBeCloseTo(aligned[1][0], 6);
  await page.keyboard.up("Shift");
  await expect.poll(() => points(preview)).toHaveLength(3);
  await page.keyboard.down("Shift");
  await page.mouse.up();
  await page.keyboard.up("Shift");

  await expect(edge).toHaveAttribute("data-target", await readId(lower));
  const attached = await points(edge);
  expect(attached).toHaveLength(2);
  expect(attached[0][0]).toBeCloseTo(attached[1][0], 6);
  expect(await upper.boundingBox()).toEqual(upperBox);
  expect(await lower.boundingBox()).toEqual(lowerBox);
  await page.getByRole("button", { name: "Undo", exact: true }).press("Enter");
  await expect.poll(() => points(edge)).toEqual(bent);
  await page.getByRole("button", { name: "Redo", exact: true }).press("Enter");
  await expect(page.getByText("Saved locally", { exact: true })).toBeVisible();
  await page.reload();
  await expect.poll(() => points(edge)).toEqual(attached);
});

test("CI-10/21 Shift-drag snaps connected anchors horizontally and vertically with grid snap enabled", async ({ page }) => {
  for (const horizontal of [true, false]) {
    await open(page, horizontal ? "Horizontal alignment" : "Vertical alignment");
    const source = await insert(page, "Start / End", "flow.terminator", 250, 180);
    const target = await insert(page, "Process", "flow.process", horizontal ? 530 : 365, horizontal ? 295 : 430);
    const edge = await link(page, source, horizontal ? "right" : "bottom", target, horizontal ? "left" : "top");
    const grid = page.getByRole("button", { name: "Snap", exact: true });
    if (await grid.getAttribute("aria-pressed") !== "true") await grid.click();
    const initial = await points(edge);
    expect(initial.length).toBeGreaterThan(2);
    const axis = horizontal ? 1 : 0;
    const zoom = parseInt((await page.getByLabel("Zoom level").textContent())!, 10) / 100;
    const correction = (initial[0][axis] - initial.at(-1)![axis]) * zoom;
    const start = await center(target);
    await pointer(page, start);
    await page.mouse.down();
    await pointer(page, {
      x: start.x + (horizontal ? 0 : correction + 10),
      y: start.y + (horizontal ? correction + 10 : 0),
    });
    await expect.poll(() => points(edge)).not.toEqual(initial);
    const unsnapped = await points(edge);
    expect(unsnapped.length).toBeGreaterThan(2);
    await page.keyboard.down("Shift");
    await expect(status(page)).toContainText(horizontal ? "aligned horizontally" : "aligned vertically");
    await expect.poll(() => points(edge)).toHaveLength(2);
    await page.keyboard.up("Shift");
    await expect.poll(() => points(edge)).toEqual(unsnapped);
    await page.keyboard.down("Shift");
    await page.mouse.up();
    await page.keyboard.up("Shift");
    await expect.poll(() => points(edge)).toHaveLength(2);
    const aligned = await points(edge);
    expect(aligned).toHaveLength(2);
    expect(aligned[0][axis]).toBe(aligned[1][axis]);
    await expect(edge).toHaveAttribute("data-route", "orthogonal");
    await canvas(page).press("Control+z");
    await expect.poll(() => points(edge)).toEqual(initial);
  }
});

test("CI-20/21 Shift previews and commits a straight connector, and Shift+S straightens a selection", async ({ page }) => {
  await open(page, "Straight connector");
  const start = await insert(page, "Start / End", "flow.terminator", 155, 180);
  const process = await insert(page, "Process", "flow.process", 450, 355);
  await startLink(page, start, "right");
  await toPort(page, process, "left");
  const preview = page.locator(".connection-preview polyline");
  const orthogonal = await preview.getAttribute("points");
  expect(orthogonal!.split(" ").length).toBeGreaterThan(2);
  await page.keyboard.down("Shift");
  await expect(preview).toHaveAttribute("points", /^\S+ \S+$/);
  await page.keyboard.up("Shift");
  await expect(preview).toHaveAttribute("points", orthogonal!);
  await page.keyboard.down("Shift");
  await page.mouse.up();
  await page.keyboard.up("Shift");
  const edge = paths(page);
  await expect(edge).toHaveAttribute("data-route", "straight");
  await expect(edge).toHaveAttribute("data-selected", "true");

  const route = inspector(page).getByRole("combobox", { name: "Connector route" });
  await route.selectOption("orthogonal");
  await expect(edge).toHaveAttribute("data-route", "orthogonal");
  const id = await edge.getAttribute("data-edge-id");
  await canvas(page).press("Shift+s");
  await expect(edge).toHaveAttribute("data-route", "straight");
  await canvas(page).press("Control+z");
  await expect(edge).toHaveAttribute("data-route", "orthogonal");

  await pointer(page, await center(reconnect(page, "target")));
  await page.mouse.down();
  await page.keyboard.down("Shift");
  await toPort(page, process, "top");
  await page.mouse.up();
  await page.keyboard.up("Shift");
  await expect(edge).toHaveAttribute("data-route", "straight");
  await expect(edge).toHaveAttribute("data-target-handle", "top");
  await expect(edge).toHaveAttribute("data-edge-id", id!);
  await canvas(page).press("Control+z");
  await expect(edge).toHaveAttribute("data-route", "orthogonal");
  await expect(edge).toHaveAttribute("data-target-handle", "left");
});

test("AC-01/03 / CI-18/19 creates branching flow, preserves attachment during transforms, and rejects invalid or cancelled links", async ({ page }, info) => {
  await open(page, "Approval flow");
  const start = await insert(page, "Start / End", "flow.terminator", 155, 180);
  const decision = await insert(page, "Decision", "flow.decision", 440, 180);
  const yes = await insert(page, "Process", "flow.process", 730, 180);
  const no = await insert(page, "Document", "flow.document", 500, 410);
  const annotation = await insert(page, "Note", "general.note", 715, 425);
  const frame = await insert(page, "Boundary", "general.boundary", 450, 555);
  const text = await insert(page, "Text", "general.text", 160, 385);
  for (const incompatible of [annotation, text]) {
    await inspector(page).getByLabel("Find an object").selectOption(await readId(incompatible));
    await expect(inspector(page).getByRole("button", { name: "Connect to…" })).toHaveCount(0);
  }
  await inspector(page).getByLabel("Find an object").selectOption(await readId(frame));
  await expect(inspector(page).getByRole("button", { name: "Connect to…" })).toBeEnabled();
  const incoming = await link(page, start, "right", decision, "left");
  const branch = await link(page, decision, "right", yes, "left");
  const next = await link(page, decision, "bottom", no, "top");
  await expect(paths(page)).toHaveCount(3);
  await inspector(page).getByLabel("Connector route").selectOption("straight");
  await expect(next).toHaveAttribute("data-route", "straight");
  expect(await points(next)).toHaveLength(2);
  expect((await points(branch)).length).toBeGreaterThanOrEqual(2);
  for (const [edge, label] of [[branch, "Yes"], [next, "No"]] as const) {
    const id = (await edge.getAttribute("data-edge-id"))!;
    await inspector(page).getByLabel("Find an object").selectOption(id);
    const input = inspector(page).getByRole("textbox", { name: "Label", exact: true });
    await input.fill(label);
    await input.press("Control+Enter");
    await expect(page.locator(".diagram-edge-label").filter({ hasText: label })).toBeVisible();
  }
  await page.getByRole("button", { name: "Export", exact: true }).click();
  const exportDialog = page.getByRole("dialog", { name: "Export diagram" });
  await exportDialog.getByLabel("Format").selectOption("svg");
  const downloading = page.waitForEvent("download");
  await exportDialog.getByRole("button", { name: "Download", exact: true }).click();
  const exported = await downloading;
  const markup = await streamText(await exported.createReadStream());
  expect(markup).toMatch(/<tspan[^>]*>Yes<\/tspan>/);
  expect(markup).toMatch(/<tspan[^>]*>No<\/tspan>/);
  await exportDialog.getByRole("button", { name: "Close", exact: true }).click();
  if (info.project.name === "chrome") await page.screenshot({ path: info.outputPath("straight-orthogonal.png") });
  await canvas(page).press("Escape");
  if (info.project.name === "chrome") await page.screenshot({ path: info.outputPath("branching-flow.png") });

  const oldPoints = await points(branch);
  const initialOtherPaths = [await points(incoming), await points(next)];
  const originalNodeId = await readId(yes);
  const originalEdgeId = await branch.getAttribute("data-edge-id");
  const body = await center(yes);
  await move(page, body, -30, 75);
  const moved = await points(branch);
  expect(moved[0]).toEqual(oldPoints[0]);
  expect(moved.at(-1)![0]).toBeCloseTo(oldPoints.at(-1)![0] - 30);
  expect(moved.at(-1)![1]).toBeCloseTo(oldPoints.at(-1)![1] + 75);
  await move(page, await center(page.locator("[data-resize='w']")), -25, 0);
  const resized = await points(branch);
  expect(resized.at(-1)![0]).toBeCloseTo(moved.at(-1)![0] - 25);
  expect(await readId(yes)).toBe(originalNodeId);
  await expect(branch).toHaveAttribute("data-edge-id", originalEdgeId!);
  await expect(branch).toHaveAttribute("data-target", originalNodeId);
  expect(resized.at(-1)![1]).toBeCloseTo(moved.at(-1)![1]);
  expect([await points(incoming), await points(next)]).toEqual(initialOtherPaths);
  if (info.project.name === "chrome") await page.screenshot({ path: info.outputPath("after-transform.png") });

  await startLink(page, decision, "right");
  await toPort(page, yes, "left", false);
  await page.mouse.up();
  await expect(status(page)).toContainText("already exists");
  await startLink(page, decision, "left");
  await toPort(page, decision, "top", false);
  await page.mouse.up();
  await expect(status(page)).toContainText("cannot loop to itself");
  await expect(paths(page)).toHaveCount(3);
  const area = (await canvas(page).boundingBox())!;
  for (const destination of [await center(annotation), await center(text), await center(frame), { x: area.x + 140, y: area.y + 530 }]) {
    await startLink(page, start, "top");
    await pointer(page, destination);
    await expect(page.locator(".connection-preview polyline")).toHaveAttribute("data-valid", "false");
    await page.mouse.up();
    await expect(status(page)).toContainText("Drop on a component connection point");
    await expect(paths(page)).toHaveCount(3);
  }
  await startLink(page, yes, "bottom");
  await toPort(page, no, "right");
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect(paths(page)).toHaveCount(3);
  await canvas(page).evaluate((element) => {
    const surface = element as HTMLElement;
    surface.addEventListener("pointerdown", (event) => { surface.dataset.testPointer = String(event.pointerId); }, { once: true });
  });
  await startLink(page, yes, "bottom");
  await toPort(page, no, "right");
  await canvas(page).dispatchEvent("pointercancel", { pointerId: Number(await canvas(page).getAttribute("data-test-pointer")) });
  await page.mouse.up();
  await expect(paths(page)).toHaveCount(3);
  await expect(page.locator(".connection-preview")).toHaveCount(0);

  await link(page, yes, "left", decision, "right");
  await link(page, decision, "top", yes, "top");
  const cycle = await link(page, no, "left", start, "bottom");
  await expect(paths(page)).toHaveCount(6);
  const archivedId = await cycle.getAttribute("data-edge-id");
  const remainingEdges = await paths(page).evaluateAll((edges, id) => edges.map((edge) => edge.getAttribute("data-edge-id")).filter((edgeId) => edgeId !== id), archivedId);
  const shapeIds = await page.locator(".react-flow__node").evaluateAll((items) => items.map((item) => item.getAttribute("data-id")));
  await canvas(page).press("Delete");
  await expect(paths(page)).toHaveCount(5);
  expect(await paths(page).evaluateAll((edges) => edges.map((edge) => edge.getAttribute("data-edge-id")))).toEqual(remainingEdges);
  expect(await page.locator(".react-flow__node").evaluateAll((items) => items.map((item) => item.getAttribute("data-id")))).toEqual(shapeIds);
  const links = await paths(page).evaluateAll((edges) => edges.map((edge) =>
    [edge.getAttribute("data-edge-id"), edge.getAttribute("data-source"), edge.getAttribute("data-target")]));
  await expect(page.getByText("Saved locally", { exact: true })).toBeVisible();
  await page.reload();
  await expect(paths(page)).toHaveCount(5);
  expect(await paths(page).evaluateAll((edges) => edges.map((edge) =>
    [edge.getAttribute("data-edge-id"), edge.getAttribute("data-source"), edge.getAttribute("data-target")]))).toEqual(links);
  const decisionId = await readId(decision);
  await inspector(page).getByLabel("Find an object").selectOption(decisionId);
  await canvas(page).press("Delete");
  await expect(decision).toHaveCount(0);
  await expect(paths(page)).toHaveCount(0);
});

test("CI-20 connects by keyboard and reconnects both ends while retaining the same edge", async ({ page }, info) => {
  await open(page, "Service dependencies");
  const client = await insert(page, "User", "arch.user", 140, 170);
  const app = await insert(page, "Application", "arch.application", 420, 171);
  const db = await insert(page, "Database", "arch.database", 700, 175);
  const server = await insert(page, "Server", "arch.server", 405, 390);
  const sourceId = await readId(client);
  const appId = await readId(app);
  const dbId = await readId(db);
  const serverId = await readId(server);
  const picker = inspector(page).getByLabel("Find an object");
  await picker.selectOption(sourceId);
  const connect = inspector(page).getByRole("button", { name: "Connect to…" });
  await connect.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Connect to…" });
  await expect(dialog.getByLabel("Source point on User")).toBeFocused();
  await expect(dialog.getByLabel("Target component").locator(`option[value="${sourceId}"]`)).toBeDisabled();
  await dialog.getByLabel("Target component").selectOption(appId);
  await expect(dialog.getByLabel("Target point")).toHaveValue("left");
  await dialog.getByRole("button", { name: "Connect", exact: true }).press("Enter");
  await expect(dialog).toHaveCount(0);
  await expect(picker).toBeFocused();
  await expect(paths(page)).toHaveCount(1);
  const id = (await paths(page).getAttribute("data-edge-id"))!;
  const connected = paths(page).and(page.locator(`[data-edge-id="${id}"]`));
  const targetPort = reconnect(page, "target");
  const sourcePort = reconnect(page, "source");
  await expect(connected).toHaveAttribute("data-selected", "true");
  if (info.project.name === "chrome") await page.screenshot({ path: info.outputPath("selected-endpoints.png") });
  await pointer(page, await center(targetPort));
  await page.mouse.down();
  await toPort(page, db, "left");
  if (info.project.name === "chrome") await page.screenshot({ path: info.outputPath("reconnect-preview.png") });
  await page.mouse.up();
  await expect(connected).toHaveAttribute("data-target", dbId);
  await expect(connected).toHaveAttribute("data-source", sourceId);
  await expect(connected).toHaveAttribute("stroke", "#64748B");
  await expect(connected).toHaveAttribute("stroke-width", "2");
  await pointer(page, await center(targetPort));
  await page.mouse.down();
  await toPort(page, client, "top", false);
  await page.mouse.up();
  await expect(connected).toHaveAttribute("data-target", dbId);
  await expect(status(page)).toContainText("cannot loop to itself");
  await inspector(page).getByRole("button", { name: "Reconnect source" }).press("Enter");
  const replace = page.getByRole("dialog", { name: "Reconnect source" });
  await replace.getByLabel("Replacement component").selectOption(serverId);
  await replace.getByLabel("Replacement point").selectOption("top");
  await replace.getByRole("button", { name: "Reconnect", exact: true }).press("Enter");
  await expect(replace).toHaveCount(0);
  await expect(connected).toHaveAttribute("data-source", serverId);
  await expect(connected).toHaveAttribute("data-source-handle", "top");
  await expect(connected).toHaveAttribute("data-target", dbId);
  await expect(sourcePort).toBeVisible();
  await pointer(page, await center(sourcePort));
  await page.mouse.down();
  await toPort(page, app, "right");
  await page.mouse.up();
  await expect(connected).toHaveAttribute("data-source", appId);
  await expect(connected).toHaveAttribute("data-target", dbId);
  if (info.project.name === "chrome") await page.screenshot({ path: info.outputPath("reconnected.png") });
  await link(page, client, "right", app, "left");
  await link(page, app, "bottom", server, "top");
  await expect(paths(page)).toHaveCount(3);
  await page.getByRole("button", { name: "Fit diagram" }).click();
  const area = (await canvas(page).boundingBox())!;
  for (const line of await paths(page).all()) {
    const box = (await line.boundingBox())!;
    expect(box.x).toBeGreaterThan(area.x);
    expect(box.y).toBeGreaterThan(area.y);
    expect(box.x + box.width).toBeLessThan(area.x + area.width);
    expect(box.y + box.height).toBeLessThan(area.y + area.height);
  }
  if (info.project.name === "chrome") await page.screenshot({ path: info.outputPath("architecture-connected.png") });
});

test("cross-boundary sample edges use parent-transformed anchors and include label ink in fit", async ({ page }) => {
  await page.goto("/editor/?id=00000000-0000-4000-8000-000000000001");
  const service = page.locator(".diagram-node").filter({ hasText: "Sample service" });
  await expect(service).toBeVisible();
  const path = paths(page).and(page.locator('[data-source="00000000-0000-4000-8000-00000000000b"][data-target="00000000-0000-4000-8000-00000000000c"]'));
  const edgeId = (await path.getAttribute("data-edge-id"))!;
  const [tip] = await points(page.locator(`[data-edge-arrow="${edgeId}"]`));
  const serviceBox = (await service.boundingBox())!;
  const area = (await canvas(page).boundingBox())!;
  const view = await page.locator(".react-flow__viewport").evaluate((element) => {
    const transform = new DOMMatrixReadOnly(getComputedStyle(element).transform);
    return { x: transform.e, y: transform.f, zoom: transform.a };
  });
  const nodeStroke = Number(await service.locator("rect").first().getAttribute("stroke-width"));
  expect(nodeStroke).toBe(1);
  expect(area.x + view.x + (tip[0] + nodeStroke / 2) * view.zoom).toBeCloseTo(serviceBox.x, 1);
  expect(area.y + view.y + tip[1] * view.zoom).toBeCloseTo(serviceBox.y + serviceBox.height / 2, 1);
  const label = page.locator(".diagram-edge-label").filter({ hasText: "HTTPS" });
  await expect(label).toBeVisible();
  const labelBox = (await label.boundingBox())!;
  expect(labelBox.x).toBeGreaterThan(area.x);
  expect(labelBox.y).toBeGreaterThan(area.y);
  expect(labelBox.x + labelBox.width).toBeLessThan(area.x + area.width);
  expect(labelBox.y + labelBox.height).toBeLessThan(area.y + area.height);
});
