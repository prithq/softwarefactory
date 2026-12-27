import { authRoutes } from "./auth.js";
import { projectRoutes } from "./projects.js";
import { recoverInterruptedRuns } from "./runs.js";
import { fixture } from "./harness/fixture.js";
import { openai } from "./harness/openai.js";
import { z } from "zod";
import { createDatabase } from "@sf/database";
import { createApp } from "./app.js";

const env = z
  .object({
    DATABASE_URL: z
      .url({ protocol: /^postgres(ql)?$/ })
      .refine((value) => Boolean(new URL(value).hostname)),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  })
  .safeParse(process.env);
if (!env.success) throw new Error("Check DATABASE_URL and PORT");

const db = createDatabase(env.data.DATABASE_URL);

async function setupRoutes() {
  const adapter = z
    .enum(["fixture", "openai"])
    .default("fixture")
    .parse(process.env.SRS_ADAPTER);
  const model =
    adapter === "fixture"
      ? fixture
      : openai(
          z.string().trim().min(1).parse(process.env.OPENAI_API_KEY),
          process.env.OPENAI_MODEL ?? "gpt-4.1-mini",
        );
  await recoverInterruptedRuns(db.client);
  const router = await authRoutes(db.client, adapter);
  router.use(projectRoutes(db.client, adapter, model));
  return router;
}

const server = createApp(db.check, await setupRoutes()).listen(
  env.data.PORT,
  "127.0.0.1",
  (error) => {
    if (error) throw error;
    console.log("API listening on port", env.data.PORT);
  },
);

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, () => server.close(() => void db.close()));
}
