import { createHash, randomBytes } from "node:crypto";
import { hash, verify } from "@node-rs/argon2";
import express from "express";
import { rateLimit } from "express-rate-limit";
import type { PrismaClient, User } from "@sf/database";
import { createAccount, credentials, registration } from "./accounts.js";
import { sendError } from "./errors.js";

const cookieName = "sf_session";
const lifetime = 7 * 24 * 60 * 60 * 1000;
const cookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  path: "/api",
} as const;

function digest(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function sessionKey(req: express.Request) {
  const token = req.headers.cookie?.match(
    /(?:^|; *)sf_session=([a-f0-9]{64})(?:;|$)/,
  )?.[1];
  return digest(token ?? "");
}

export async function authRoutes(db: PrismaClient, adapter: string) {
  const router = express.Router();
  const fallbackHash = await hash(randomBytes(32));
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

  async function startSession(
    req: express.Request,
    res: express.Response,
    user: User,
  ) {
    const token = randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + lifetime);
    await db.$transaction([
      db.authSession.deleteMany({
        where: {
          OR: [
            { tokenHash: sessionKey(req) },
            { expiresAt: { lte: new Date() } },
          ],
        },
      }),
      db.authSession.create({
        data: { tokenHash: digest(token), accountId: user.id, expiresAt },
      }),
    ]);
    res.cookie(cookieName, token, { ...cookieOptions, expires: expiresAt });
    res.json({ user });
  }

  router.post("/auth/signup", limit, async (req, res) => {
    const data = registration.parse(req.body);
    let user: User;
    try {
      user = await createAccount(db, data, "CLIENT");
    } catch (error) {
      if (error instanceof Error && "code" in error && error.code === "P2002") {
        return sendError(
          res,
          409,
          "ACCOUNT_EXISTS",
          "This email is already registered. Sign in instead.",
        );
      }
      throw error;
    }
    await startSession(req, res, user);
  });

  router.post("/auth/login", limit, async (req, res) => {
    const { email, password } = credentials.parse(req.body);
    const account = await db.account.findUnique({
      where: { email },
      include: { user: true },
    });
    const valid = await verify(account?.passwordHash ?? fallbackHash, password);
    if (!account || !valid) {
      return sendError(
        res,
        401,
        "INVALID_LOGIN",
        "Incorrect email or password.",
      );
    }
    await startSession(req, res, account.user);
  });

  router.post("/auth/logout", async (req, res) => {
    await db.authSession.deleteMany({ where: { tokenHash: sessionKey(req) } });
    res.clearCookie(cookieName, cookieOptions);
    res.sendStatus(204);
  });

  router.use(async (req, res, next) => {
    const session = await db.authSession.findUnique({
      where: { tokenHash: sessionKey(req), expiresAt: { gt: new Date() } },
      select: { account: { select: { user: true } } },
    });
    if (!session) return sendError(res, 401, "SESSION", "Please sign in.");
    res.locals.user = session.account.user;
    next();
  });

  router.get("/session", async (_req, res) => {
    const user: User = res.locals.user;
    const employees =
      user.role === "ADMIN"
        ? await db.user.findMany({
            where: { role: "EMPLOYEE", account: { isNot: null } },
            orderBy: { name: "asc" },
          })
        : [];
    res.json({ user, employees, adapter });
  });

  return router;
}
