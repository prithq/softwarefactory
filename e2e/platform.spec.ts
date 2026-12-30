import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { test, expect } from "@playwright/test";

test("prompt, invitation, team access, human assistance and worker controls", async ({
  page,
  browser,
}) => {
  test.setTimeout(60000);
  const slug = randomUUID();
  const email = (name: string) => name + "-" + slug + "@example.test";
  const password = randomUUID();
  function provision(name: string, role: string) {
    return execFileSync(
      process.execPath,
      [
        "--env-file-if-exists=.env.demo",
        "apps/api/dist/staff.js",
        role,
        email(name),
        name,
      ],
      { input: password, encoding: "utf8" },
    )
      .trim()
      .split(" ")[2]!;
  }
  provision("Admin", "ADMIN");
  const second = provision("Second", "EMPLOYEE");
  const admin = await browser.newPage();
  const staff = await browser.newPage();
  const brief = "Build a reading list " + slug.slice(0, 6);
  await page.goto("/");
  await page.getByLabel("Project brief").fill(brief);
  await page.getByText("Start building", { exact: true }).click();
  await page.getByLabel("Full name").fill("Reader");
  await page.getByLabel("Email address").fill(email("reader"));
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByLabel("Project brief")).toHaveValue(brief);
  await page.getByRole("radio", { name: /AI with human engineers/ }).check();
  await page.getByRole("button", { name: "Create project" }).click();
  await expect(page.getByRole("heading", { name: brief })).toBeVisible();
  const id = new URL(page.url()).pathname;
  const path = "/api/projects" + id;
  await page.getByText(/Project notes ·/).click();
  await page
    .getByLabel("Request human assistance")
    .fill("Can we export books?");
  await page.getByRole("button", { name: "Request help" }).click();
  await expect(page.getByText("Can we export books?")).toBeVisible();
  expect(
    (await page.request.post(path + "/voice", { data: {} })).status(),
  ).toBe(503);
  expect(
    (await page.request.post(path + "/video", { data: {} })).status(),
  ).toBe(403);
  expect(
    (
      await page.request.post("/api/team/invite", {
        data: { email: email("new") },
      })
    ).status(),
  ).toBe(403);
  await admin.request.post("/api/auth/login", {
    data: { email: email("Admin"), password },
  });
  await admin.goto(id);
  await admin.getByLabel("Search projects").fill(brief);
  await admin.getByLabel("Filter projects").selectOption("help");
  await expect(admin.getByRole("row").filter({ hasText: brief })).toContainText(
    "AI with human engineers",
  );
  await admin.locator(".directory summary").click();
  await expect(
    admin.getByText(email("reader"), { exact: false }),
  ).toBeVisible();
  await admin.getByLabel("Employee email").fill(email("new"));
  await admin.getByText("Create invite link").click();
  const link = await admin.getByLabel("Invite link").inputValue();
  await staff.goto(link);
  await staff.getByLabel("Full name").fill("Teammate");
  await staff.getByLabel("Email address").fill(email("new"));
  await staff.getByLabel("Password", { exact: true }).fill(password);
  await staff.getByRole("button", { name: "Create account" }).click();
  await expect(
    staff.getByRole("link", { name: "Assigned projects" }),
  ).toBeVisible();
  await staff.setViewportSize({ width: 390, height: 844 });
  await staff.getByRole("button", { name: "Toggle navigation" }).click();
  await expect(
    staff.getByRole("link", { name: "Assigned projects" }),
  ).toBeVisible();
  await staff.getByRole("button", { name: "Close menu" }).click();
  await expect(
    staff.getByRole("link", { name: "Assigned projects" }),
  ).toBeHidden();
  await expect(staff).toHaveURL("/dashboard/employee");
  const employee = (await (await staff.request.get("/api/session")).json()).user
    .id;
  expect((await staff.request.get(path)).status()).toBe(404);
  expect(
    (await staff.request.post(path + "/video", { data: {} })).status(),
  ).toBe(404);
  const assign = (ids: string[]) =>
    admin.request.put(path + "/employees", { data: { ids } });
  expect((await assign([employee, second])).status()).toBe(204);
  await staff.goto(id);
  await expect(staff.getByText("Team · Second, Teammate")).toBeVisible();
  expect(
    (await staff.request.post(path + "/voice", { data: {} })).status(),
  ).toBe(403);
  expect(
    (await staff.request.post(path + "/video", { data: {} })).status(),
  ).toBe(503);
  await staff.getByLabel("Resolution").fill("Use CSV");
  await staff.getByRole("button", { name: "Resolve" }).click();
  await expect(staff.getByText(/Resolved by/)).toBeVisible();
  await staff
    .getByLabel("Project note", { exact: true })
    .fill("Include offline access");
  await staff.getByText("Add note").click();
  await expect(staff.getByText("Include offline access")).toBeVisible();
  const read = async () => (await staff.request.get(path)).json();
  const client = await (await page.request.get(path)).json();
  expect(client.notes).toHaveLength(1);
  expect(client.notes[0].resolution).toBe("Use CSV");
  const requirements = {
    kind: "REQUIREMENTS",
    text: "Export the reading list to CSV.",
  };
  expect(
    (
      await staff.request.post(path + "/notes", { data: requirements })
    ).status(),
  ).toBe(403);
  expect(
    (await page.request.post(path + "/notes", { data: requirements })).status(),
  ).toBe(204);
  await page.reload();
  await expect(page.getByText(requirements.text)).toBeVisible();
  const started = await staff.request.post(path + "/runs", {
    data: { transcript: "Read books" },
  });
  const run = path + "/runs/" + (await started.json()).id;
  expect((await read()).runs[0].brief).toContain("Include offline access");
  expect(
    (await staff.request.put(run, { data: { action: "cancel" } })).status(),
  ).toBe(403);
  const events = await page.request.get(run + "/events");
  expect(await events.text()).toContain("completed");
  expect((await assign([])).status()).toBe(204);
  expect((await staff.request.get(path)).status()).toBe(404);
  expect(
    (
      await staff.request.post(path + "/video", { data: { action: "join" } })
    ).status(),
  ).toBe(404);
  expect((await staff.request.get(run + "/events")).status()).toBe(404);
  await admin.getByLabel("Refresh").click();
  await admin
    .locator(".member")
    .filter({ hasText: email("new") })
    .getByText("Disable")
    .click();
  await expect(
    admin
      .locator(".member")
      .filter({ hasText: email("new") })
      .getByText("Enable"),
  ).toBeVisible();
  expect((await staff.request.get("/api/session")).status()).toBe(401);
  expect((await assign([employee])).status()).toBe(400);
  await staff.close();
  await admin.close();
});
