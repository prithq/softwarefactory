import { z } from "zod";
import { srsSchema, type Srs } from "@sf/contracts";

export type Snapshot = { brief: string; transcript: string };

export function segments(input: Snapshot) {
  return (["brief", "transcript"] as const)
    .flatMap((source) =>
      input[source]
        .split(/\r?\n/)
        .map((text) => text.trim())
        .filter(Boolean)
        .map((text) => ({ source, text })),
    )
    .map((entry, index) => ({ ...entry, id: index + 1 }));
}

export type Segment = ReturnType<typeof segments>[number];
type Call = { id: string; name: string; args: string };
export type Reply = { call: Call } | { output: string };
export type Exchange = { call: Call; result: Segment };
export type Model = (
  sources: Segment[],
  history: Exchange[],
  signal: AbortSignal,
) => Promise<Reply>;
export type Log = (kind: string, detail: string) => Promise<void>;

export class DraftError extends Error {}
export const toolName = "get_source_segment";
export const argumentsSchema = z.strictObject({
  segmentId: z.number().int().positive(),
});

function decode(value: string) {
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return null;
  }
}

async function executeTool(
  call: Call,
  sources: Segment[],
  log: Log,
): Promise<Exchange> {
  const parsed = argumentsSchema.safeParse(decode(call.args));
  const result = parsed.success
    ? sources[parsed.data.segmentId - 1]
    : undefined;

  if (call.name !== toolName || !result) {
    await log("call", "Rejected tool request");
    throw new DraftError("Invalid tool or segment");
  }

  await log("call", toolName + "(" + result.id + ")");
  await log("result", "Returned " + result.source + " segment #" + result.id);
  return { call, result };
}

function validateDraft(output: string, sources: Segment[]): Srs {
  const parsed = srsSchema.safeParse(decode(output));
  if (!parsed.success) throw new DraftError("Invalid SRS output");

  const requirements = [
    ...parsed.data.functional,
    ...parsed.data.nonFunctional,
  ];
  for (const requirement of requirements) {
    if (requirement.sources.some((id) => !sources[id - 1])) {
      throw new DraftError("Unknown source reference");
    }
  }

  return parsed.data;
}

export async function generate(
  input: Snapshot,
  model: Model,
  log: Log,
  { steps = 8, timeoutMs = 60000 } = {},
): Promise<Srs> {
  const sources = segments(input);
  const history: Exchange[] = [];
  const controller = new AbortController();

  const timeout = new DraftError("Model timeout");
  const timer = setTimeout(() => controller.abort(timeout), timeoutMs);
  const deadline = new Promise<never>((_, reject) => {
    controller.signal.addEventListener("abort", () => reject(timeout), {
      once: true,
    });
  });

  async function runSteps() {
    for (let step = 1; step <= steps; step++) {
      controller.signal.throwIfAborted();
      await log("request", "Model request " + step);
      controller.signal.throwIfAborted();
      const reply = await model(sources, history, controller.signal);
      controller.signal.throwIfAborted();

      if ("call" in reply) {
        history.push(await executeTool(reply.call, sources, log));
        continue;
      }

      await log("validation", "Checking SRS structure and source references");
      return validateDraft(reply.output, sources);
    }

    throw new DraftError("Model step limit reached");
  }

  try {
    return await Promise.race([runSteps(), deadline]);
  } finally {
    clearTimeout(timer);
  }
}
