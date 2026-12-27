import { text } from "node:stream/consumers";
import { createDatabase } from "@sf/database";
import { z } from "zod";
import { createAccount, registration } from "./accounts.js";

const [role, email, name] = process.argv.slice(2);
const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl || process.stdin.isTTY) {
  throw new Error("Set DATABASE_URL and pipe a password through stdin.");
}

const input = registration.safeParse({
  name,
  email,
  password: (await text(process.stdin)).replace(/\r?\n$/, ""),
});
const staffRole = z.enum(["ADMIN", "EMPLOYEE"]).safeParse(role);

if (!input.success || !staffRole.success) {
  throw new Error(
    "Expected ADMIN or EMPLOYEE, email, name and a 12–256 character password.",
  );
}

const db = createDatabase(databaseUrl);
try {
  const user = await createAccount(db.client, input.data, staffRole.data);
  console.log("Created", user.role, user.id);
} catch {
  console.error(
    "Could not create staff account. Check the database and use a new email.",
  );
  process.exitCode = 1;
} finally {
  await db.close();
}
