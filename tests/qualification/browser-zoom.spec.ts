import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { chromium, expect, test } from "@playwright/test";

test("NFR-06 uses a 125% native page zoom in a disposable browser profile", async ({ baseURL }, info) => {
  const profile = info.outputPath("zoom-profile");
  const preferences = join(profile, "Default");
  await mkdir(preferences, { recursive: true });
  // Chromium stores the default storage partition under "x" and uses base-1.2 zoom levels.
  const level = Math.log(1.25) / Math.log(1.2);
  await writeFile(join(preferences, "Preferences"), JSON.stringify({ partition: { default_zoom_level: { x: level } } }));
  const context = await chromium.launchPersistentContext(profile, {
    channel: info.project.use.channel, baseURL, viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, headless: true,
  });
  try {
    const page = context.pages()[0] ?? await context.newPage();
    await page.goto("/");
    const browserZoom = await page.evaluate(() => ({ dpr: devicePixelRatio, cssWidth: innerWidth, pinch: visualViewport?.scale }));
    expect(browserZoom.dpr).toBeCloseTo(1.25, 3);
    expect(browserZoom.cssWidth).toBe(1152);
    expect(browserZoom.pinch).toBe(1);
    await page.getByRole("link", { name: "Open sample diagram" }).click();
    const canvas = page.getByRole("region", { name: "Diagram canvas" });
    await expect(canvas).toBeVisible();
    await expect(page.locator(".diagram-node").first()).toBeVisible();
    const zoom = page.getByLabel("Zoom level");
    await page.getByRole("button", { name: "Reset zoom", exact: true }).click();
    await expect(zoom).toHaveText("100%");
    await page.reload();
    await expect(canvas).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(browserZoom.cssWidth);
    await writeFile(info.outputPath("browser-zoom.json"), JSON.stringify(browserZoom, null, 2));
  } finally { await context.close(); }
});
