import { z } from "zod";
export const healthSchema = z.object({ status: z.literal("ok") });
export const readySchema = z.object({ status: z.literal("ready") });
export const errorSchema = z.object({
  error: z.object({ code: z.string(), message: z.string() }),
});
export type Health = z.infer<typeof healthSchema>;
export type Ready = z.infer<typeof readySchema>;
export type ApiError = z.infer<typeof errorSchema>;

const line = z.string().trim().min(1).max(4000);
const requirement = z.strictObject({
  text: line,
  sources: z.array(z.number().int().positive()).min(1),
});
export const srsSchema = z.strictObject({
  summary: line,
  scopeIn: z.array(line).min(1),
  scopeOut: z.array(line),
  functional: z.array(requirement).min(1),
  nonFunctional: z.array(requirement),
  acceptanceCriteria: z.array(line).min(1),
  assumptions: z.array(line),
  openQuestions: z.array(line),
});
export type Srs = z.infer<typeof srsSchema>;
export type Person = {
  id: string;
  name: string;
  role: "ADMIN" | "CLIENT" | "EMPLOYEE";
};
export type Member = Person & { disabled: boolean; email: string };
export type Session = {
  user: Person;
  employees: Member[];
  clients: Member[];
  adapter: string;
  voice: boolean;
  video: boolean;
};
export type Review = {
  decision: "APPROVED" | "CHANGES_REQUESTED";
  comment: string | null;
  createdAt: string;
};
export type Draft = {
  id: string;
  version: number;
  content: Srs;
  createdAt: string;
  adapter: string;
  review: Review | null;
};
export type TimelineEvent = { kind: string; detail: string; createdAt: string };
export type Run = {
  id: string;
  status:
    "QUEUED" | "CANCELLED" | "PAUSED" | "RUNNING" | "COMPLETED" | "FAILED";
  createdAt: string;
  adapter: string;
  transcript?: string;
  brief?: string;
  events: TimelineEvent[];
  draft?: { version: number } | null;
};
export type Project = {
  delivery: "AI_ONLY" | "WITH_ENGINEERS" | null;
  callUntil: string | null;
  id: string;
  title: string;
  brief: string;
  owner: Person;
  employees: Person[];
  notes: {
    id: string;
    kind: "HELP" | "INSTRUCTION" | "REQUIREMENTS";
    text: string;
    author: string;
    resolution: string | null;
    resolvedBy: string | null;
  }[];
  drafts: Draft[];
  runs?: Run[];
};
