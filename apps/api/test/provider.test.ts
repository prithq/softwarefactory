import { afterEach, expect, test, vi } from "vitest";
import { generate, toolName } from "../src/harness/index.js";
import { openai } from "../src/harness/openai.js";
import { fixture } from "../src/harness/fixture.js";

afterEach(() => vi.unstubAllGlobals());

test("the SDK returns a tool result with its original call ID and keeps sources out of system instructions", async () => {
  const input = { brief: "Reserve rooms", transcript: "List free rooms" };
  const log = async () => {};
  const expected = await generate(input, fixture, log);
  const messages = [
    {
      role: "assistant",
      tool_calls: [
        {
          id: "call-1",
          type: "function",
          function: { name: toolName, arguments: '{"segmentId":2}' },
        },
      ],
    },
    { role: "assistant", content: JSON.stringify(expected) },
  ];

  const transport = vi.fn(async (_url: string, init: RequestInit) => {
    const request = JSON.parse(String(init.body));
    expect(request.tools).toHaveLength(1);
    expect(request.messages[0].content).not.toContain(input.transcript);

    if (messages.length === 1) {
      expect(request.messages.at(-1)).toMatchObject({
        role: "tool",
        tool_call_id: "call-1",
        content: JSON.stringify({
          source: "transcript",
          text: input.transcript,
          id: 2,
        }),
      });
    }

    const message = messages.shift();
    const reason = message?.tool_calls ? "tool_calls" : "stop";
    return Response.json({ choices: [{ message, finish_reason: reason }] });
  });

  vi.stubGlobal("fetch", transport);
  const result = await generate(input, openai("test-only", "test-model"), log);
  expect(result).toEqual(expected);
  expect(transport).toHaveBeenCalledTimes(2);
});
