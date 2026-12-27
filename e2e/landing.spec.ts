import { expect, test } from "@playwright/test";

for (const width of [1440, 768, 390, 320]) {
  test("public navigation at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const sessionCalls: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("/api/session"))
        sessionCalls.push(request.url());
    });

    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "From idea to",
    );
    expect(sessionCalls).toEqual([]);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    await page.evaluate(() => document.fonts.ready.then(() => true));
    const navHeight = await page
      .locator("nav")
      .evaluate((nav) => nav.clientHeight);
    expect(navHeight).toBeLessThan(80);

    await page.screenshot({
      path: ".turbo/landing-" + width + ".png",
      fullPage: true,
    });

    for (const name of [
      "Process",
      "Projects",
      "FAQ",
      "Sign in",
      "Start a project",
    ]) {
      await page.keyboard.press("Tab");
      await expect(page.getByRole("link", { name }).first()).toBeFocused();
    }

    for (const name of ["Process", "Projects", "FAQ"]) {
      await page.getByRole("link", { name }).click();
      await expect(page).toHaveURL(new RegExp("#" + name.toLowerCase() + "$"));
      if (name === "Projects") {
        await page.getByRole("button", { name: "Next project" }).click();
        await expect(
          page.getByRole("heading", { name: "Design reviews" }),
        ).toBeVisible();
        await page.getByRole("button", { name: "Previous project" }).click();
        await expect(
          page.getByRole("heading", { name: "Studio bookings" }),
        ).toBeVisible();
      }
    }
    for (const summary of await page.locator("summary").all()) {
      await page.keyboard.press("Tab");
      await expect(summary).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(summary.locator("+ p")).toBeVisible();
    }

    await page.getByRole("link", { name: "Back to top" }).click();
    await expect(page).toHaveURL(/#top$/);
    await page.getByRole("link", { name: "Start a project" }).last().click();
    await expect(page.getByLabel("Full name")).toBeVisible();
    await page.getByRole("link", { name: "Software Factory" }).click();
    await page.getByRole("link", { name: "Sign in" }).click();
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
    await page.screenshot({ path: ".turbo/signin-" + width + ".png" });
  });
}
