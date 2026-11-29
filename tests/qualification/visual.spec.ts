import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { expect, firefox, test, type Page } from "@playwright/test";

const evidence = "docs/04-development/evidence";
const format = (page: Page) => page.getByRole("dialog", { name: "Export diagram" });

async function openStandalone(page: Page, svg: string, png: string, width: number, height: number, expected: string[]) {
  const remote: string[] = [];
  page.on("request", (request) => { if (request.url().startsWith("http")) remote.push(request.url()); });
  await page.goto(pathToFileURL(svg).href);
  const rendered = await page.locator("svg").evaluate((node) => {
    const root = node as unknown as SVGSVGElement;
    const view = root.getBoundingClientRect();
    const text = Array.from(root.querySelectorAll("text"));
    return {
      values: text.map((element) => element.textContent),
      visible: text.every((element) => {
        const bounds = element.getBoundingClientRect();
        return bounds.width > 0 && bounds.height > 0 && bounds.left >= view.left && bounds.top >= view.top &&
          bounds.right <= view.right && bounds.bottom <= view.bottom;
      }),
      iconPaths: root.querySelectorAll("g[stroke-linecap='round'] path").length,
      routes: root.querySelectorAll("polyline").length,
      unwanted: root.querySelectorAll("image,script,foreignObject,[href],[style]").length,
    };
  });
  expect(rendered.visible).toBe(true);
  expect(rendered.unwanted).toBe(0);
  expect(rendered.routes).toBeGreaterThan(0);
  for (const label of expected) expect(rendered.values).toContain(label);
  if (expected.includes("Completed")) expect(rendered.iconPaths).toBeGreaterThan(0);
  await page.goto(pathToFileURL(png).href);
  await expect.poll(() => page.locator("img").evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight])).toEqual([width, height]);
  expect(remote).toEqual([]);
}

test("CL-21 / AC-02 / AC-07 compares detached native exports to the frozen Phase 10 controls", async ({ page, context }, info) => {
  test.setTimeout(180_000);
  const reports = [];
  for (const [diagram, expected, nodes, groups] of [
    ["flowchart", ["Yes", "No"], 6, 0],
    ["architecture", ["Completed", "In progress", "Pending", "Example organization systems", "Public application"], 10, 3],
  ] as const) {
    const base = `${evidence}/PHASE-10-export-${diagram}`;
    await page.goto("/");
    await page.getByRole("button", { name: "Import JSON", exact: true }).click();
    const importer = page.getByRole("dialog", { name: "Import JSON" });
    await importer.getByLabel("JSON file").setInputFiles(`${base}.json`);
    await importer.getByRole("button", { name: "Import diagram", exact: true }).click();
    await expect(page.locator(".projection .diagram-node")).toHaveCount(nodes);
    await expect(page.locator(".projection .diagram-frame")).toHaveCount(groups);
    const results: string[] = [];
    for (const type of ["svg", "png"] as const) {
      await page.getByRole("button", { name: "Export", exact: true }).click();
      await format(page).getByLabel("Format").selectOption(type);
      const downloadEvent = page.waitForEvent("download");
      await format(page).getByRole("button", { name: "Download", exact: true }).click();
      const download = await downloadEvent;
      const destination = info.outputPath(`${diagram}.${type}`);
      await download.saveAs(destination);
      expect(await download.failure()).toBeNull();
      results.push(destination);
      await format(page).getByRole("button", { name: "Close", exact: true }).click();
    }
    const [svg, png] = results;
    const current = await readFile(png);
    const baseline = await readFile(`${base}.png`);
    const width = current.readUInt32BE(16), height = current.readUInt32BE(20);
    expect([width, height]).toEqual([baseline.readUInt32BE(16), baseline.readUInt32BE(20)]);
    const delta = await page.evaluate(async ({ previous, next, width, height, grayscale }) => {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d")!;
      const data = async (value: number[]) => {
        const image = await createImageBitmap(new Blob([Uint8Array.from(value)], { type: "image/png" }));
        context.drawImage(image, 0, 0, width, height);
        image.close();
        return context.getImageData(0, 0, width, height).data;
      };
      const before = await data(previous), after = await data(next);
      let overTolerance = 0;
      for (let i = 0; i < before.length; i += 4) {
        if ([0, 1, 2, 3].some((channel) => Math.abs(before[i + channel] - after[i + channel]) / 255 > .10)) overTolerance++;
      }
      let grayscalePng: number[] | undefined;
      if (grayscale) {
        for (let i = 0; i < after.length; i += 4) after[i] = after[i + 1] = after[i + 2] =
          Math.round(.2126 * after[i] + .7152 * after[i + 1] + .0722 * after[i + 2]);
        context.putImageData(new ImageData(after, width, height), 0, 0);
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
        if (blob) grayscalePng = [...new Uint8Array(await blob.arrayBuffer())];
      }
      canvas.width = canvas.height = 0;
      return { overTolerance, fraction: overTolerance / (width * height), grayscalePng };
    }, { previous: [...baseline], next: [...current], width, height, grayscale: diagram === "architecture" && info.project.name === "chrome" });
    if (delta.grayscalePng) await writeFile(info.outputPath("architecture-grayscale.png"), Uint8Array.from(delta.grayscalePng));
    const viewer = await context.newPage();
    try { await openStandalone(viewer, svg, png, width, height, [...expected]); }
    finally { await viewer.close(); }
    let independentVersion: string | undefined;
    if (info.project.name === "chrome") {
      const independent = await firefox.launch({ channel: undefined, headless: true });
      try {
        await openStandalone(await independent.newPage(), svg, png, width, height, [...expected]);
        independentVersion = independent.version();
      } finally { await independent.close(); }
    }
    reports.push({ diagram, width, height, overTolerance: delta.overTolerance, fraction: delta.fraction, independentVersion });
  }
  await writeFile(info.outputPath("comparison.json"), JSON.stringify(reports, null, 2));
  expect(reports.filter(({ fraction }) => fraction > .01), "Above threshold requires manual visual review").toEqual([]);
});
