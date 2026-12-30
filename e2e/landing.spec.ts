import { expect, test } from "@playwright/test";

for (const width of [1440, 768, 390, 320]) {
  test("public navigation at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const sessionCalls: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("/api/session"))
        sessionCalls.push(request.url());
    });

    await page.route("**/api/session", (route) =>
      route.fulfill({ status: 401 }),
    );
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "From a rough brief",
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
      "How it works",
      "Workspace",
      "Teams",
      "Start a project",
    ]) {
      await page.keyboard.press("Tab");
      await expect(page.getByRole("link", { name }).first()).toBeFocused();
    }
    for (const [name, id] of [
      ["How it works", "process"],
      ["Workspace", "workspace"],
      ["Teams", "teams"],
    ] as const) {
      await page.locator("nav").getByRole("link", { name }).click();
      await expect(page).toHaveURL(new RegExp("#" + id + "$"));
    }
    await page.getByRole("button", { name: "01 Plan" }).click();
    await page.getByText("Start build", { exact: true }).click();
    await page.getByText("Review build").click();
    await page.getByText("Approve release").click();
    await expect(page.getByText("Approved · Reset demo")).toBeVisible();
    await page.getByLabel("Next week").click();
    await expect(page.getByText("Mar 17 – Mar 23")).toBeVisible();
    await page.getByText("Open preview").click();
    const preview = page.getByRole("dialog");
    await preview.getByText("9:00 AM").click();
    await preview.getByText("Confirm booking").click();
    await expect(preview.getByText("Booking confirmed")).toBeVisible();
    await preview.getByText("Close").click();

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
