import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

test("registration, session persistence and sign out", async ({ page }) => {
  const api = page.request;
  const email = randomUUID() + "@example.test";
  const password = randomUUID().slice(0, 6);
  const data = { name: "Riley", email, password };

  expect((await api.get("/api/projects")).status()).toBe(401);
  expect(
    (
      await api.post("/api/auth/signup", {
        data: { ...data, password: password.slice(0, 5) },
      })
    ).status(),
  ).toBe(400);
  expect(
    (
      await api.post("/api/auth/signup", { data: { ...data, role: "ADMIN" } })
    ).status(),
  ).toBe(400);
  await page.goto("/dashboard");
  await page.getByRole("link", { name: "Create account" }).click();
  await page.getByLabel("Full name").fill(data.name);
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Riley")).toBeVisible();
  await expect(page).toHaveURL("/dashboard/client");
  await page.reload();
  await expect(page.getByText("Riley")).toBeVisible();
  await expect(page).toHaveURL("/dashboard/client");
  const session = await (await api.get("/api/session")).json();
  expect(session.user.role).toBe("CLIENT");
  expect(session.employees).toEqual([]);
  expect(session.user).not.toHaveProperty("account");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/");
  expect((await api.get("/api/projects")).status()).toBe(401);
  expect(
    (
      await api.post("/api/auth/signup", {
        data: { ...data, password: password.slice(0, 5) },
      })
    ).status(),
  ).toBe(400);
  expect((await api.post("/api/auth/signup", { data })).status()).toBe(409);

  await page.getByRole("link", { name: "Sign in" }).click();
  await page.getByLabel("Email address").fill(email.toUpperCase());
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Riley")).toBeVisible();
  await expect(page).toHaveURL("/dashboard/client");
});
