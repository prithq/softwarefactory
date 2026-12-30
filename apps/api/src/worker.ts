import { setTimeout as delay } from "node:timers/promises";
import { createDatabase } from "@sf/database";
import { executeRun, recoverInterruptedRuns } from "./runs.js";
import { fixture, invalidFixture } from "./harness/fixture.js";
import { openai } from "./harness/openai.js";
import type { Model } from "./harness/index.js";

if (!process.env.DATABASE_URL) throw new Error("Set DATABASE_URL");
const db = createDatabase(process.env.DATABASE_URL);
const models = new Map<string, Model>();
if (process.env.SRS_ADAPTER === "openai" && process.env.OPENAI_API_KEY)
  models.set(
    "openai",
    openai(
      process.env.OPENAI_API_KEY,
      process.env.OPENAI_MODEL || "gpt-4.1-mini",
    ),
  );
if (process.env.NODE_ENV === "test" && process.env.SRS_ADAPTER === "fixture") {
  models.set("fixture", fixture);
  models.set("invalid fixture", invalidFixture);
}
let stopping = false;
for (const signal of ["SIGTERM", "SIGINT"])
  process.once(signal, () => {
    stopping = true;
  });
try {
  if (models.size) {
    await recoverInterruptedRuns(db.client);
    console.log("Draft worker ready");
    while (!stopping) {
      const next = await db.client.run.findFirst({
        where: { status: "QUEUED", adapter: { in: [...models.keys()] } },
        orderBy: { createdAt: "asc" },
      });
      if (!next) {
        await delay(500);
        continue;
      }
      const claimed = await db.client.run.updateMany({
        where: { id: next.id, status: "QUEUED", attempt: next.attempt },
        data: { status: "RUNNING" },
      });
      if (claimed.count)
        await executeRun(db.client, next.id, models.get(next.adapter)!);
    }
  } else console.log("Draft worker disabled");
} finally {
  await db.close();
}
