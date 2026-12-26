import { Router } from "express";
import type { Health, Ready } from "@sf/contracts";
import { sendError } from "./errors.js";

export function statusRoutes(checkDatabase: () => Promise<void>) {
  const router = Router();
  router.get("/health", (_req, res) => {
    res.json({ status: "ok" } satisfies Health);
  });
  router.get("/ready", async (_req, res) => {
    try {
      await checkDatabase();
    } catch {
      return sendError(
        res,
        503,
        "DATABASE_UNAVAILABLE",
        "Database unavailable",
      );
    }
    res.json({ status: "ready" } satisfies Ready);
  });
  return router;
}
