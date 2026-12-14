import type { Page } from "@playwright/test";

export function inspectorSummary(page: Page, title: "Appearance" | "Position & size" | "Hierarchy" | "Connector label" | "Adjust route") {
  return page.getByRole("complementary", { name: "Properties" }).locator("summary").filter({ hasText: title });
}

export async function openInspectorSection(page: Page, title: Parameters<typeof inspectorSummary>[1]) {
  const summary = inspectorSummary(page, title);
  const open = await summary.evaluate((element) => element.closest("details")!.open);
  if (!open) await summary.click();
}
