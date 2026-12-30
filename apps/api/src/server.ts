import { authRoutes } from "./auth.js";
import { projectRoutes } from "./projects.js";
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

function setupRoutes() {
  const adapter =
    process.env.SRS_ADAPTER === "fixture" && process.env.NODE_ENV === "test"
      ? "fixture"
      : process.env.SRS_ADAPTER === "openai" && process.env.OPENAI_API_KEY
        ? "openai"
        : "off";
  const router = authRoutes(db.client, adapter);
  router.use(projectRoutes(db.client, adapter));
  return router;
}

const server = createApp(db.check, setupRoutes()).listen(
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
