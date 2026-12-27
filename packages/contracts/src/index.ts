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
export type Session = { user: Person; employees: Person[]; adapter: string };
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
  status: "RUNNING" | "COMPLETED" | "FAILED";
  createdAt: string;
  adapter: string;
  transcript: string;
  events: TimelineEvent[];
  draft: { version: number } | null;
};
export type Project = {
  id: string;
  title: string;
  brief: string;
  owner: Person;
  employee: Person | null;
  drafts: Draft[];
  runs?: Run[];
};
