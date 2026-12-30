import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { test, expect } from "@playwright/test";

test("draft, review, retry and assign a project", async ({ page }) => {
  const title = "Studio bookings " + Date.now();
  const transcript = "Members can reserve an available room.";
  const api = page.request;
  const password = randomUUID();
  const suffix = randomUUID();
  const email = (id: string) => id + "-" + suffix + "@example.test";

  function staff(name: string, role: string) {
    const output = execFileSync(
      process.execPath,
      [
        "--env-file-if-exists=.env.demo",
        "apps/api/dist/staff.js",
        role,
        email(name),
        name + " " + suffix.slice(0, 6),
      ],
      { input: password, encoding: "utf8" },
    );
    return output.trim().split(" ")[2]!;
  }

  const switchTo = async (id: string) => {
    const login = await api.post("/api/auth/login", {
      data: { email: email(id), password },
    });
    expect(login.ok()).toBe(true);
    await page.goto("/dashboard");
    await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
  };

  test.setTimeout(60000);
  expect((await api.get("/api/ready")).status()).toBe(200);
  staff("ava", "ADMIN");
  staff("jo", "EMPLOYEE");
  staff("sam", "EMPLOYEE");
  await api.post("/api/auth/signup", {
    data: { name: "Leo", email: email("leo"), password },
  });
  await api.post("/api/auth/logout", { data: {} });
  await page.goto("/");
  await page.getByRole("link", { name: "Start a project" }).first().click();
  await page.getByLabel("Full name").fill("Maya");
  await page.getByLabel("Email address").fill(email("maya"));
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText(/Fixture mode/)).toBeVisible();
  await page.getByLabel("Project title").fill(title);
  await page
    .getByLabel("Project brief")
    .fill("Help members book studio rooms online.");
  await page.getByRole("button", { name: "Create project" }).click();
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  const path = "/api/projects" + new URL(page.url()).pathname;
  const read = async () => (await api.get(path)).json();
  const generate = async () =>
    page.getByRole("button", { name: "Generate SRS" }).click();

  await switchTo("ava");
  await expect(page.getByText("Assigned employees · Unassigned")).toBeVisible();
  await page.getByLabel("Discovery transcript").fill(transcript);
  await generate();
  await expect(page.getByText("Fixture output")).toBeVisible();
  const first = await read();
  expect(first.employees).toEqual([]);
  expect(
    first.runs[0].events.map((event: { kind: string }) => event.kind),
  ).toEqual([
    "request",
    "call",
    "result",
    "request",
    "validation",
    "completed",
  ]);
  const review = path + "/drafts/" + first.drafts[0].id + "/review";
  const approve = () => api.post(review, { data: { decision: "APPROVED" } });
  expect((await approve()).status()).toBe(403);

  await switchTo("jo");
  await expect(page.getByText(title)).toHaveCount(0);
  expect((await api.get(path)).status()).toBe(404);
  expect(
    (await api.post(path + "/runs", { data: { transcript } })).status(),
  ).toBe(404);

  await switchTo("leo");
  expect((await api.get(path)).status()).toBe(404);
  expect((await approve()).status()).toBe(404);

  await switchTo("maya");
  expect((await read()).runs[0].transcript).toBeUndefined();
  await page.getByRole("button", { name: "Approve version" }).click();
  await expect(page.locator("blockquote")).toContainText("Approved");
  expect((await approve()).status()).toBe(409);

  await switchTo("ava");
  await page.getByLabel("Test invalid output").check();
  await generate();
  await expect(page.getByText(/Invalid SRS output/)).toBeVisible();
  expect((await read()).drafts).toHaveLength(1);
  await generate();
  await expect(page.getByText(/Saved version 2/)).toBeVisible();

  await switchTo("maya");
  await page.getByLabel("Review comment").fill("Include cancellations");
  await page.getByRole("button", { name: "Request changes" }).click();
  await expect(page.locator("blockquote")).toContainText(
    "Include cancellations",
  );

  await switchTo("ava");
  await page.getByText("Assigned employees · Unassigned").click();
  await page.getByLabel(email("sam")).click();
  await expect(page.getByText(/Assigned employees · sam/)).toBeVisible();
  await switchTo("sam");
  await expect(page.getByText(/Saved version 2/)).toBeVisible();
  await page
    .getByLabel("Discovery transcript")
    .fill("Members can cancel a reservation.");
  await generate();
  await expect(page.getByText(/Saved version 3/)).toBeVisible();
  const { drafts } = await read();
  expect(drafts.map((draft: { version: number }) => draft.version)).toEqual([
    3, 2, 1,
  ]);
  expect(drafts[1].review.comment).toBe("Include cancellations");
  expect(drafts[2].review.decision).toBe("APPROVED");
  expect(drafts[2].content).toEqual(first.drafts[0].content);
  await switchTo("jo");
  expect((await api.get(path)).status()).toBe(404);
});
