import { createHash } from "node:crypto";
import OpenAI from "openai";
import { z } from "zod";

export async function voiceSession(key: string) {
  const model = process.env.OPENAI_REALTIME_MODEL || "gpt-realtime";
  const client = new OpenAI({ apiKey: key, timeout: 10000, maxRetries: 0 });
  const { value } = await client.realtime.clientSecrets.create({
    expires_after: { anchor: "created_at", seconds: 60 },
    session: { type: "realtime", model },
  });
  return { value, model };
}

export async function videoRoom(
  key: string,
  projectId: string,
  members: string[],
  user: { id: string; name: string },
  until: Date,
) {
  const name =
    "sf-" +
    createHash("sha256")
      .update(JSON.stringify([projectId, until, members.slice().sort()]))
      .digest("hex")
      .slice(0, 32);
  const now = Math.floor(Date.now() / 1000);
  async function daily(path: string, body?: unknown) {
    return fetch("https://api.daily.co/v1/" + path, {
      method: body ? "POST" : "GET",
      signal: AbortSignal.timeout(8000),
      headers: {
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  }
  let room = await daily("rooms/" + name);
  if (room.status === 404) {
    room = await daily("rooms", {
      name,
      privacy: "private",
      properties: {
        exp: Math.floor(until.getTime() / 1000),
        eject_at_room_exp: true,
        enable_prejoin_ui: true,
        enable_knocking: false,
      },
    });
    if (!room.ok) room = await daily("rooms/" + name);
  }
  if (!room.ok) throw new Error("Room unavailable");
  const { url } = z
    .object({
      privacy: z.literal("private"),
      url: z.url({ protocol: /^https$/ }),
    })
    .parse(await room.json());
  const response = await daily("meeting-tokens", {
    properties: {
      room_name: name,
      user_id: user.id,
      user_name: user.name,
      is_owner: false,
      exp: now + 300,
    },
  });
  if (!response.ok) throw new Error("Token unavailable");
  const { token } = z
    .object({ token: z.string() })
    .parse(await response.json());
  return { url: url + "?t=" + encodeURIComponent(token) };
}
