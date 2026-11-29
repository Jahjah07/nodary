import { defineConfig } from "@playwright/test";
import production from "./playwright.config";

export default defineConfig({
  ...production,
  testDir: "./tests/qualification",
  projects: production.projects?.map((project) => project.name === "chromium"
    ? { ...project, testIgnore: "**/browser-zoom.spec.ts" }
    : project),
  use: { ...production.use, viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
});
