import { test, expect } from "@playwright/test";
test("disposable tooling smoke", async ({ page }) => {
  await page.goto("/");
  const output = page.locator("output");
  await expect(output).toHaveText("Disposable tooling fixture");
  await expect(output).toHaveCSS("color", "rgb(23, 84, 82)");
});
if (process.env.FULL === "1") {
  test("fixture visual stability at two widths", async ({ page }) => {
    for (const width of [400, 1200]) {
      await page.setViewportSize({ width, height: 600 });
      await page.goto("/");
      const output = page.locator("output");
      await expect(output).toBeInViewport({ ratio: 1 });
      const baseline = await output.screenshot();
      await page.reload();
      expect(await output.screenshot()).toEqual(baseline);
    }
  });
}
