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
const server = createApp(db.check).listen(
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
