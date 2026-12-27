import express from "express";
import { handleError, sendError } from "./errors.js";
import { statusRoutes } from "./status.js";

export function createApp(
  checkDatabase: () => Promise<void>,
  routes?: express.Router,
) {
  const app = express();
  app.disable("x-powered-by");
  app.use("/api", statusRoutes(checkDatabase));
  if (routes) app.use("/api", routes);
  app.use((_req, res) => sendError(res, 404, "NOT_FOUND", "Route not found"));
  app.use(handleError);
  return app;
}
