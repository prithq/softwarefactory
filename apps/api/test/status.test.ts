import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import { test, expect, vi } from "vitest";
import { createApp } from "../src/app.js";

// Exercise the Express middleware stack without binding a network port.
async function get(
  url: string,
  check = vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
) {
  const req = new IncomingMessage(new Socket());
  req.method = "GET";
  req.url = url;
  const res = new ServerResponse(req);
  const body = new Promise<string>((resolve) => {
    res.end = (chunk: unknown) => {
      resolve(String(chunk));
      return res;
    };
  });
  createApp(check)(req, res);
  const json = JSON.parse(await body);
  expect(res.getHeader("content-type")).toMatch(/application\/json/);
  return { status: res.statusCode, json };
}
test("health is independent of PostgreSQL", async () => {
  const check = vi.fn<() => Promise<void>>();
  expect(await get("/api/health", check)).toEqual({
    status: 200,
    json: { status: "ok" },
  });
  expect(check).not.toHaveBeenCalled();
});
test("ready checks the database", async () => {
  const check = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);
  expect(await get("/api/ready", check)).toEqual({
    status: 200,
    json: { status: "ready" },
  });
  expect(check).toHaveBeenCalledOnce();
});
test("database failure is sanitized", async () => {
  const check = vi
    .fn<() => Promise<void>>()
    .mockRejectedValue(new Error("private connection info"));
  expect(await get("/api/ready", check)).toEqual({
    status: 503,
    json: {
      error: { code: "DATABASE_UNAVAILABLE", message: "Database unavailable" },
    },
  });
});
