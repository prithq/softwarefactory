import { z } from "zod";
import { createHash, randomBytes } from "node:crypto";
import { hash, verify } from "@node-rs/argon2";
import express from "express";
import { rateLimit } from "express-rate-limit";
import type { PrismaClient, User } from "@sf/database";
import { createAccount, credentials, registration } from "./accounts.js";
import { sendError } from "./errors.js";

import { betterAuth } from "better-auth";
import { prismaAdapter } from "@better-auth/prisma-adapter";
import { fromNodeHeaders } from "better-auth/node";

export const person = { id: true, name: true, role: true } as const;
function digest(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

export function authRoutes(db: PrismaClient, adapter: string) {
  const production = process.env.NODE_ENV === "production";
  const secret =
    process.env.BETTER_AUTH_SECRET ||
    (!production ? randomBytes(32).toString("hex") : undefined);
  if (
    !secret ||
    secret.length < 32 ||
    (production && !process.env.BETTER_AUTH_URL)
  )
    throw new Error("Set BETTER_AUTH_SECRET and BETTER_AUTH_URL");
  const auth = betterAuth({
    baseURL: process.env.BETTER_AUTH_URL || "http://127.0.0.1:5173",
    secret,
    database: prismaAdapter(db, { provider: "postgresql", transaction: true }),
    user: {
      additionalFields: {
        role: {
          type: ["CLIENT", "EMPLOYEE", "ADMIN"],
          input: false,
          defaultValue: "CLIENT",
        },
      },
    },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 6,
      maxPasswordLength: 256,
      password: {
        hash: async (password) => hash(password),
        verify: async ({ hash, password }) => verify(hash, password),
      },
    },
    session: { expiresIn: 604800, disableSessionRefresh: true },
    advanced: {
      cookiePrefix: "sf",
      defaultCookieAttributes: {
        path: "/api",
        sameSite: "lax",
        httpOnly: true,
        secure: production,
      },
    },
  });
  const router = express.Router();
  const limit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    skipSuccessfulRequests: true,
    message: {
      error: {
        code: "RATE_LIMIT",
        message: "Too many attempts. Try again in 15 minutes.",
      },
    },
  });

  router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (
      req.method !== "GET" &&
      (!req.is("application/json") ||
        req.get("Sec-Fetch-Site") === "cross-site")
    ) {
      return sendError(
        res,
        403,
        "INVALID_REQUEST",
        "Use the same-origin JSON API.",
      );
    }
    next();
  });
  router.use(express.json({ limit: "256kb" }));

  async function forward(response: Response, res: express.Response) {
    if (!response.ok) {
      const conflict = [409, 422].includes(response.status);
      return sendError(
        res,
        conflict ? 409 : 401,
        "AUTH",
        conflict
          ? "Email already registered."
          : "Check your email and password.",
      );
    }
    for (const cookie of response.headers.getSetCookie())
      res.append("Set-Cookie", cookie);
    res.sendStatus(204);
  }
  router.post("/auth/signup", limit, async (req, res) => {
    const body = registration.parse(req.body);
    await forward(await auth.api.signUpEmail({ body, asResponse: true }), res);
  });
  router.post(["/auth/login", "/auth/accept"], limit, async (req, res) => {
    if (req.path === "/auth/accept") {
      const { token, ...data } = registration
        .extend({ token: z.string().length(64) })
        .parse(req.body);
      const accepted = await db.$transaction(async (tx) => {
        const invite = await tx.invitation.deleteMany({
          where: {
            tokenHash: digest(token),
            email: data.email,
            expiresAt: { gt: new Date() },
          },
        });
        if (!invite.count) return false;
        await createAccount(tx, data, "EMPLOYEE");
        return true;
      });
      if (!accepted)
        return sendError(
          res,
          400,
          "INVALID",
          "Invitation expired or email does not match",
        );
      req.body = { email: data.email, password: data.password };
    }
    const body = credentials.parse(req.body);
    if (
      await db.user.findFirst({ where: { email: body.email, disabled: true } })
    )
      return sendError(res, 401, "AUTH", "Check your email and password.");
    await forward(await auth.api.signInEmail({ body, asResponse: true }), res);
  });
  router.post("/auth/logout", async (req, res) =>
    forward(
      await auth.api.signOut({
        headers: fromNodeHeaders(req.headers),
        asResponse: true,
      }),
      res,
    ),
  );

  router.use(async (req, res, next) => {
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });
    const user =
      session &&
      (await db.user.findUnique({
        where: { id: session.user.id, disabled: false },
        select: person,
      }));
    if (!user) return sendError(res, 401, "SESSION", "Please sign in.");
    res.locals.user = user;
    res.locals.sessionId = session!.session.id;
    next();
  });
  router.get("/session", async (_req, res) => {
    const user: User = res.locals.user;
    const people =
      user.role === "ADMIN"
        ? await db.user.findMany({
            where: {
              OR: [
                { role: "CLIENT" },
                { role: "EMPLOYEE", accounts: { some: {} } },
              ],
            },
            select: { ...person, disabled: true, email: true },
            orderBy: { name: "asc" },
          })
        : [];
    res.json({
      user,
      adapter,
      employees: people.filter((p) => p.role === "EMPLOYEE"),
      clients: people.filter((p) => p.role === "CLIENT"),
      video: Boolean(process.env.DAILY_API_KEY),
      voice: Boolean(process.env.OPENAI_API_KEY),
    });
  });
  router.use("/team", (req, res, next) => {
    if (res.locals.user.role !== "ADMIN")
      return sendError(res, 403, "FORBIDDEN", "Admins only");
    next();
  });
  router.post("/team/invite", async (req, res) => {
    const { email } = credentials.pick({ email: true }).parse(req.body);
    if (await db.user.findUnique({ where: { email } }))
      return sendError(res, 409, "EXISTS", "Account already registered");
    const token = randomBytes(32).toString("hex");
    const data = {
      email,
      tokenHash: digest(token),
      expiresAt: new Date(Date.now() + 86400000),
    };
    await db.invitation.upsert({
      where: { email },
      create: data,
      update: data,
    });
    res.json({ token });
  });
  router.put("/team/:id", async (req, res) => {
    const { disabled } = z
      .strictObject({ disabled: z.boolean() })
      .parse(req.body);
    const changed = await db.$transaction(async (tx) => {
      const result = await tx.user.updateMany({
        where: { id: req.params.id, role: "EMPLOYEE" },
        data: { disabled },
      });
      if (result.count && disabled) {
        await tx.session.deleteMany({ where: { userId: req.params.id } });
        await tx.project.updateMany({
          where: {
            employees: { some: { id: req.params.id } },
            callUntil: { not: null },
          },
          data: { callUntil: null },
        });
        await tx.user.update({
          where: { id: req.params.id },
          data: { assigned: { set: [] } },
        });
      }
      return result.count;
    });
    if (!changed) return sendError(res, 404, "MISSING", "Employee unavailable");
    res.sendStatus(204);
  });
  return router;
}
