import { z } from "zod";
export const healthSchema = z.object({ status: z.literal("ok") });
export const readySchema = z.object({ status: z.literal("ready") });
export const errorSchema = z.object({
  error: z.object({ code: z.string(), message: z.string() }),
});
export type Health = z.infer<typeof healthSchema>;
export type Ready = z.infer<typeof readySchema>;
export type ApiError = z.infer<typeof errorSchema>;
