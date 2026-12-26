import express from "express";
import { handleError, sendError } from "./errors.js";
import { statusRoutes } from "./status.js";

export function createApp(checkDatabase: () => Promise<void>) {
  const app = express();
  app.disable("x-powered-by");
  app.use("/api", statusRoutes(checkDatabase));
  app.use((_req, res) => sendError(res, 404, "NOT_FOUND", "Route not found"));
  app.use(handleError);
  return app;
}
