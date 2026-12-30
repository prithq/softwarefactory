import { afterEach, expect, test, vi } from "vitest";
import { videoRoom, voiceSession } from "../src/communication.js";
afterEach(() => vi.unstubAllGlobals());

test("Daily uses a private room and a short-lived non-owner token tied to that room", async () => {
  const calls: Record<string, unknown>[] = [];
  const fetcher = vi.fn(async (url: string, options: RequestInit) => {
    if (!options.body) return new Response(null, { status: 404 });
    const body = JSON.parse(String(options.body));
    calls.push(body);
    return Response.json(
      url.endsWith("/rooms")
        ? { privacy: "private", url: "https://example.daily.co/" + body.name }
        : { token: "short-lived" },
    );
  });
  vi.stubGlobal("fetch", fetcher);
  const until = new Date(Date.now() + 3600000);
  const user = { id: "123", name: "Jo" };
  const call = await videoRoom("server-only", "p", ["a", "b"], user, until);
  expect(call.url).toBe(
    "https://example.daily.co/" + calls[0]!.name + "?t=short-lived",
  );
  expect(calls[0]).toMatchObject({
    privacy: "private",
    properties: { enable_knocking: false },
  });
  expect(calls[1]).toMatchObject({
    properties: {
      room_name: calls[0]!.name,
      is_owner: false,
      user_id: "123",
      exp: expect.any(Number),
    },
  });
  await videoRoom("server-only", "p", ["b"], user, until);
  expect(calls[2]!.name).not.toBe(calls[0]!.name);
});

test("Realtime exposes only the ephemeral secret and selected model", async () => {
  vi.stubGlobal("fetch", async (url: string, options: RequestInit) => {
    expect(String(url)).toContain("/realtime/client_secrets");
    expect(JSON.parse(String(options.body))).toMatchObject({
      expires_after: { seconds: 60 },
      session: { type: "realtime" },
    });
    return Response.json({ value: "temporary", unused: "private" });
  });
  expect(await voiceSession("server-only")).toEqual({
    value: "temporary",
    model: expect.any(String),
  });
});
