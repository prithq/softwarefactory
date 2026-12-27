import { toolName, type Model } from "./index.js";

export const fixture: Model = async (sources, history) => {
  const segment = sources.find((s) => s.source === "transcript")!;
  if (!history.length) {
    return {
      call: {
        id: "fixture-1",
        name: toolName,
        args: JSON.stringify({ segmentId: segment.id }),
      },
    };
  }

  const brief = sources[0]!.text.slice(0, 1500);
  const context = history[0]!.result.text.slice(0, 1500);
  return {
    output: JSON.stringify({
      summary: brief,
      scopeIn: [context],
      scopeOut: [],
      functional: [{ text: context, sources: [segment.id] }],
      nonFunctional: [],
      acceptanceCriteria: ["Demonstrate the following behavior: " + context],
      assumptions: [],
      openQuestions: ["Which performance targets should apply?"],
    }),
  };
};

export const invalidFixture: Model = async () => ({
  output: '{"summary":"Incomplete"}',
});
