import { openInspectorSection } from "../inspector";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { readFile, writeFile } from "node:fs/promises";
import fixture from "../fixtures/benchmark/DGS-10_Reference_Benchmark_100N_150E_v1.json";

type Point = { x: number; y: number };
type Frames = Window & { nodaryFrames?: { stop: boolean; values: number[] } };
const measured = 20;
const warmups = 3;
const fixtureBytes = Buffer.from(JSON.stringify(fixture));
test.use({ trace: "off" });
const canvas = (page: Page) => page.getByRole("region", { name: "Diagram canvas" });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const editor = (page: Page) => page.locator(".projection .diagram-node");

function summary(values: number[]) {
  if (!values.length) return null;
  const ordered = [...values].sort((a, b) => a - b);
  const middle = Math.floor(ordered.length / 2);
  return { n: values.length, median: ordered.length % 2 ? ordered[middle] : (ordered[middle - 1] + ordered[middle]) / 2,
    p95: ordered[Math.ceil(.95 * ordered.length) - 1], max: ordered.at(-1)! };
}

async function duration(page: Page, metric: string) {
  return page.evaluate((name) => {
    const latest = performance.getEntriesByName(name, "measure").at(-1);
    if (!latest) throw Error(`No recorded measurement for ${name}. Build with NEXT_PUBLIC_NODARY_BENCHMARK=1.`);
    return latest.duration;
  }, metric);
}

async function importReference(page: Page) {
  await page.goto("/");
  await button(page, "Import JSON").click();
  const dialog = page.getByRole("dialog", { name: "Import JSON" });
  await dialog.getByLabel("JSON file").setInputFiles({ name: "reference.json", mimeType: "application/json", buffer: fixtureBytes });
  await dialog.getByRole("button", { name: "Import diagram", exact: true }).click();
  await expect(editor(page)).toHaveCount(100);
  await expect(page.locator(".connection-line")).toHaveCount(150);
  return page.url();
}

async function download(page: Page, format: "json" | "svg" | "png") {
  await button(page, "Export").click();
  const dialog = page.getByRole("dialog", { name: "Export diagram" });
  await dialog.getByLabel("Format").selectOption(format);
  if (format === "png") await expect(dialog.getByLabel("Scale")).toHaveValue("2");
  const started = page.waitForEvent("download");
  await dialog.getByRole("button", { name: "Download", exact: true }).click();
  const file = await started;
  expect(await file.failure()).toBeNull();
  await expect(dialog.getByRole("status")).toContainText("Download started");
  await dialog.getByRole("button", { name: "Close", exact: true }).click();
  return file;
}

async function point(locator: Locator) {
  const bounds = (await locator.boundingBox())!;
  return { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
}

async function bringIntoView(page: Page, target: Locator) {
  const origin = await point(canvas(page));
  for (let i = 0; i < 12; i++) {
    const p = await point(target);
    const dx = p.x - origin.x, dy = p.y - origin.y;
    if (Math.abs(dx) < 75 && Math.abs(dy) < 75) return p;
    await page.mouse.move(origin.x, origin.y);
    await page.mouse.down({ button: "middle" });
    await page.mouse.move(origin.x - Math.sign(dx) * Math.min(Math.abs(dx), 180),
      origin.y - Math.sign(dy) * Math.min(Math.abs(dy), 220), { steps: 6 });
    await page.mouse.up({ button: "middle" });
  }
  throw Error("Could not pan the benchmark target into view.");
}

async function frames(page: Page, at: Point, kind: "node" | "group" | "resize" | "pan", target?: Locator) {
  const mouseButton = kind === "pan" ? "middle" : "left";
  const projection = page.locator(".react-flow__viewport");
  const before = target ? await target.boundingBox() : await projection.getAttribute("style");
  await page.mouse.move(at.x, at.y);
  await page.mouse.down({ button: mouseButton });
  await page.mouse.move(at.x + 10, at.y + 8, { steps: 4 });
  await page.evaluate(() => {
    const data = { stop: false, values: [] as number[] };
    (window as Frames).nodaryFrames = data;
    const next = (stamp: number) => {
      if (data.stop) return;
      data.values.push(stamp);
      requestAnimationFrame(next);
    };
    requestAnimationFrame(next);
  });
  const start = performance.now();
  while (performance.now() - start < 3000) {
    const elapsed = performance.now() - start;
    await page.mouse.move(at.x + 26 + 14 * Math.sin(elapsed / 370), at.y + 16 + 10 * Math.cos(elapsed / 340));
    await new Promise((resolve) => setTimeout(resolve, 12));
  }
  const observed = await page.evaluate(() => {
    const data = (window as Frames).nodaryFrames!;
    data.stop = true;
    return data.values.slice(1).map((stamp, i) => stamp - data.values[i]);
  });
  const preview = target ? await target.boundingBox() : await projection.getAttribute("style");
  if (kind !== "pan") await page.keyboard.press("Escape");
  await page.mouse.up({ button: mouseButton });
  expect(preview, `${kind} must change the active preview`).not.toEqual(before);
  expect(observed.length).toBeGreaterThan(1);
  return observed;
}

test("DGS-10 PF-01–09 production reference qualification", async ({ browser, context, page }, info) => {
  test.setTimeout(15 * 60_000);
  const raw: Record<string, number[]> = {};
  const record = (name: string, value: number) => { (raw[name] ??= []).push(value); };
  const encoded: { bytes: number; width: number; height: number; nominalRgbaBytes: number }[] = [];
  await context.addInitScript(() => {
    const native = IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction = function (names, mode, options) {
      const start = performance.now();
      const tx = native.call(this, names, mode, options);
      if (mode === "readwrite" && tx.objectStoreNames.contains("documents")) {
        tx.addEventListener("complete", () => performance.measure("PF-04", { start, end: performance.now() }), { once: true });
      }
      return tx;
    };
  });
  let href = "";
  const store = async () => {
    await writeFile(info.outputPath("benchmark.json"), JSON.stringify({
      browser: info.project.name, browserVersion: browser.version(), fixture: "DGS-10_Reference_Benchmark_100N_150E_v1.json",
      viewport: { width: 1440, height: 900, dpr: 1 }, warmups, measured, raw, encoded,
      summary: Object.fromEntries(Object.entries(raw).map(([name, values]) => [name, summary(values)])),
    }, null, 2));
  };
  try {
    for (let i = -warmups; i < measured; i++) {
      href = await importReference(page);
      const timings = await duration(page, "PF-06-parse") + await duration(page, "PF-06-create");
      if (i >= 0) record("PF-06", timings);
    }
    for (let i = 0; i < measured; i++) {
      const cold = await context.newPage();
      try {
        await cold.addInitScript(() => {
          function ready() {
            const button = document.querySelector<HTMLButtonElement>('button[title="Export diagram"]');
            if (button && !button.disabled && button.getBoundingClientRect().height > 0 &&
              document.querySelectorAll(".projection .diagram-node").length === 100 &&
              document.querySelectorAll(".connection-line").length === 150) performance.mark("cold-editor-ready");
            else requestAnimationFrame(ready);
          }
          requestAnimationFrame(ready);
        });
        await cold.goto(href, { waitUntil: "commit" });
        await cold.waitForFunction(() => performance.getEntriesByName("cold-editor-ready").length === 1);
        record("PF-01", await cold.evaluate(() => performance.getEntriesByName("cold-editor-ready")[0].startTime));
      } finally { await cold.close(); }
    }
    await page.bringToFront();
    await button(page, "Reset zoom").click();
    await expect(page.getByLabel("Zoom level")).toHaveText("100%");
    expect(await page.evaluate(() => [innerWidth, innerHeight, devicePixelRatio])).toEqual([1440, 900, 1]);
    const node = editor(page).first();
    const nodeId = await node.locator("..").getAttribute("data-id");
    const picker = page.getByRole("combobox", { name: "Find an object" });
    await picker.selectOption(nodeId!);
    await openInspectorSection(page, "Position & size");
    const x = page.getByRole("textbox", { name: "X", exact: true });
    const baseline = Number(await x.inputValue());
    for (let i = -warmups; i < measured; i++) {
      await expect(page.getByText("Saved locally", { exact: true })).toBeVisible();
      await page.evaluate(() => performance.clearMeasures());
      await x.fill(String(baseline + (i % 2 === 0 ? 2 : 1)));
      await x.press("Enter");
      await expect(page.getByText("Unsaved changes", { exact: true })).toBeVisible();
      await expect(page.getByText("Saved locally", { exact: true })).toBeVisible();
      for (const key of ["PF-03", "PF-04", "PF-05"]) {
        const value = await duration(page, key);
        if (i >= 0) record(key, value);
      }
    }
    for (const [name, format] of [["PF-07", "json"], ["PF-08", "svg"], ["PF-09", "png"]] as const) {
      for (let i = -warmups; i < measured; i++) {
        const file = await download(page, format);
        const elapsed = await duration(page, name) + (format === "json" ? 0 : await duration(page, "PF-export-scene"));
        if (i >= 0) {
          record(name, elapsed);
          if (format === "png") {
            const bytes = await readFile((await file.path())!);
            const width = bytes.readUInt32BE(16), height = bytes.readUInt32BE(20);
            encoded.push({ bytes: bytes.length, width, height, nominalRgbaBytes: width * height * 4 });
          }
        }
        await file.delete();
      }
    }
    await store();
    const atNode = await bringIntoView(page, node);
    for (let i = 0; i < 10; i++) {
      raw[`PF-02-node-${i + 1}`] = await frames(page, atNode, "node", node);
    }
    await context.tracing.start({ screenshots: true, snapshots: true });
    try { await frames(page, atNode, "node", node); }
    finally { await context.tracing.stop({ path: info.outputPath("node-drag-trace.zip") }); }
    const title = page.locator(".frame-title").first();
    const atGroup = await bringIntoView(page, title);
    const groupId = await title.locator("..").getAttribute("data-frame-id");
    if (!groupId) throw Error("The reference boundary title has no selection ID.");
    for (let i = 0; i < 3; i++) raw[`PF-02-group-${i + 1}`] = await frames(page, atGroup, "group", title);
    for (let i = 0; i < 3; i++) {
      await bringIntoView(page, node);
      await picker.selectOption(nodeId!);
      raw[`PF-02-resize-${i + 1}`] = await frames(page, await point(page.locator("[data-resize='se']")), "resize", node);
      raw[`PF-02-pan-${i + 1}`] = await frames(page, await point(canvas(page)), "pan");
    }
    for (const [zoom, control] of [[25, "Zoom out"], [200, "Zoom in"]] as const) {
      for (let i = 0; i < 12 && await page.getByLabel("Zoom level").textContent() !== `${zoom}%`; i++) await button(page, control).click();
      await expect(page.getByLabel("Zoom level")).toHaveText(`${zoom}%`);
      raw[`PF-02-diagnostic-${zoom}`] = await frames(page, await point(canvas(page)), "pan");
    }
  } finally { await store(); }
});

test("DGS-10 PF-10 uses equal graph and history checkpoints for retained heap", async ({ browser, context, page }, info) => {
  test.setTimeout(180_000);
  await importReference(page);
  const nodeId = (await editor(page).first().locator("..").getAttribute("data-id"))!;
  const cdp = await context.newCDPSession(page);
  async function collect() {
    await cdp.send("HeapProfiler.collectGarbage");
    return (await cdp.send("Runtime.getHeapUsage")).usedSize;
  }
  async function cycle() {
    await page.getByRole("combobox", { name: "Find an object" }).selectOption(nodeId);
    await openInspectorSection(page, "Position & size");
    const x = page.getByRole("textbox", { name: "X", exact: true });
    const original = await x.inputValue();
    await x.fill(String(Number(original) + 1));
    await x.press("Enter");
    await expect(button(page, "Undo")).toBeEnabled();
    await (await download(page, "png")).delete();
    await button(page, "Undo").click();
    await expect(x).toHaveValue(original);
    await expect(page.getByText("Saved locally", { exact: true })).toBeVisible();
    await page.reload();
    await expect(editor(page)).toHaveCount(100);
    await expect(page.locator(".connection-line")).toHaveCount(150);
    await expect(button(page, "Undo")).toBeDisabled();
    await expect(button(page, "Redo")).toBeDisabled();
  }
  try {
    for (let i = 0; i < warmups; i++) await cycle();
    const initialBytes = await collect();
    const raw: number[] = [];
    for (let i = 0; i < 10; i++) {
      await cycle();
      raw.push(await collect());
    }
    await writeFile(info.outputPath("heap.json"), JSON.stringify({
      metric: "PF-10", browser: info.project.name, version: browser.version(), initialBytes, raw,
      retainedGrowthBytes: raw.at(-1)! - initialBytes,
    }, null, 2));
  } finally { await cdp.detach(); }
});

test("DGS-10 investigates reference routing and the 200% pan frame outlier", async ({ context, page }, info) => {
  test.setTimeout(120_000);
  await importReference(page);
  await button(page, "Reset zoom").click();
  const node = editor(page).first();
  const id = (await node.locator("..").getAttribute("data-id"))!;
  const route = page.locator(`.connection-line[data-source="${id}"],.connection-line[data-target="${id}"]`).first();
  const start = await bringIntoView(page, node);
  const before = await route.getAttribute("points");
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 50, start.y + 35, { steps: 8 });
  await expect.poll(() => route.getAttribute("points")).not.toBe(before);
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect(route).toHaveAttribute("points", before!);
  for (let i = 0; i < 6 && await page.getByLabel("Zoom level").textContent() !== "200%"; i++) {
    await button(page, "Zoom in").click();
  }
  await expect(page.getByLabel("Zoom level")).toHaveText("200%");
  const runs: number[][] = [];
  await context.tracing.start({ screenshots: true, snapshots: true });
  try {
    for (let i = 0; i < 5; i++) runs.push(await frames(page, await point(canvas(page)), "pan"));
  } finally {
    await context.tracing.stop({ path: info.outputPath("pan-200-trace.zip") });
    await writeFile(info.outputPath("pan-200.json"), JSON.stringify({
      browser: info.project.name, zoom: 200, raw: runs, summaries: runs.map(summary),
    }, null, 2));
  }
});
