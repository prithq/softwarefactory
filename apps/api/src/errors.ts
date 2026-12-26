import type { ErrorRequestHandler, Response } from "express";
import type { ApiError } from "@sf/contracts";
export function sendError(
  res: Response,
  status: number,
  code: string,
  message: string,
) {
  res.status(status).json({ error: { code, message } } satisfies ApiError);
}
export const handleError: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) return next(error);
  sendError(res, 500, "INTERNAL_ERROR", "Unexpected server error");
};
