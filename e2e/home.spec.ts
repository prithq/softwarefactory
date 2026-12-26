import { test, expect } from "@playwright/test";
test("the home page connects through Vite and handles an outage", async ({
  page,
}) => {
  await page.goto("/");
  const status = page.getByRole("status");
  await expect(status).toHaveText("Connected");
  const ready = await page.request.get("/api/ready");
  expect(ready.status()).toBe(200);
  expect(await ready.json()).toEqual({ status: "ready" });
  await page.route("**/api/health", (route) => route.abort());
  await page.getByRole("button", { name: "Check again" }).click();
  await expect(status).toHaveText("Unavailable");
});
