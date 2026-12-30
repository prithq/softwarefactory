import express from "express";
import { z } from "zod";
import type { PrismaClient, User } from "@sf/database";
import { person } from "./auth.js";
import { rateLimit } from "express-rate-limit";
import { setTimeout as delay } from "node:timers/promises";
import { voiceSession, videoRoom } from "./communication.js";
import { control, enqueue, requestHelp } from "./tasks.js";

import { sendError } from "./errors.js";

const projectInput = z.strictObject({
  delivery: z.enum(["AI_ONLY", "WITH_ENGINEERS"]).default("AI_ONLY"),
  title: z.string().trim().max(120).optional(),
  brief: z.string().trim().min(1).max(10000),
});

const runInput = z.strictObject({
  transcript: z.string().trim().min(1).max(30000),
  invalid: z.boolean().optional(),
});

const reviewInput = z.discriminatedUnion("decision", [
  z.strictObject({ decision: z.literal("APPROVED") }),
  z.strictObject({
    decision: z.literal("CHANGES_REQUESTED"),
    comment: z.string().trim().min(1).max(2000),
  }),
]);

function visibility(user: User) {
  if (user.role === "CLIENT") return { ownerId: user.id };
  if (user.role === "EMPLOYEE")
    return { employees: { some: { id: user.id, disabled: false } } };
  return {};
}

export function projectRoutes(db: PrismaClient, adapter: string) {
  const router = express.Router();

  router.post("/projects", async (req, res) => {
    const user: User = res.locals.user;
    if (user.role !== "CLIENT")
      return sendError(res, 403, "FORBIDDEN", "Clients only");
    const data = projectInput.parse(req.body);
    res.status(201).json(
      await db.project.create({
        data: {
          ...data,
          title:
            data.title ||
            data.brief.split(/\s+/).slice(0, 8).join(" ").slice(0, 120),
          ownerId: user.id,
        },
      }),
    );
  });

  router.get(["/projects", "/projects/:id"], async (req, res) => {
    const user: User = res.locals.user;
    const rows = await db.project.findMany({
      where: {
        ...visibility(user),
        id: z.string().optional().parse(req.params.id),
      },
      orderBy: { createdAt: "desc" },
      include: {
        owner: { select: person },
        employees: {
          select: person,
          where: { disabled: false },
          orderBy: { name: "asc" },
        },
        notes: {
          where: user.role === "CLIENT" ? { kind: { not: "INSTRUCTION" } } : {},
          orderBy: { createdAt: "desc" },
        },
        drafts: {
          orderBy: { version: "desc" },
          include: { review: true, run: { select: { adapter: true } } },
        },
        runs:
          user.role !== "CLIENT"
            ? {
                orderBy: { createdAt: "desc" },
                include: {
                  events: { orderBy: { position: "asc" } },
                  draft: { select: { version: true } },
                },
              }
            : {
                orderBy: { createdAt: "desc" },
                select: {
                  id: true,
                  status: true,
                  adapter: true,
                  createdAt: true,
                  events: {
                    orderBy: { position: "asc" },
                    select: { createdAt: true, kind: true, detail: true },
                  },
                },
              },
      },
    });
    const projects = rows.map((project) => ({
      ...project,
      drafts: project.drafts.map(({ run, ...draft }) => ({
        ...draft,
        adapter: run.adapter,
      })),
    }));
    if (req.params.id && !projects.length)
      return sendError(res, 404, "MISSING", "Project unavailable");
    res.json(req.params.id ? projects[0] : projects);
  });

  router.put("/projects/:id/employees", async (req, res) => {
    if (res.locals.user.role !== "ADMIN")
      return sendError(res, 403, "FORBIDDEN", "Admins only");
    const { ids } = z
      .strictObject({ ids: z.array(z.string()).max(100) })
      .parse(req.body);
    const count = await db.user.count({
      where: {
        id: { in: ids },
        role: "EMPLOYEE",
        disabled: false,
        accounts: { some: {} },
      },
    });
    if (count !== ids.length)
      return sendError(res, 400, "INVALID", "Unknown employee");
    if (!(await db.project.findUnique({ where: { id: req.params.id } })))
      return sendError(res, 404, "MISSING", "Project unavailable");
    await db.project.update({
      where: { id: req.params.id },
      data: { callUntil: null, employees: { set: ids.map((id) => ({ id })) } },
    });
    res.sendStatus(204);
  });

  router.use("/projects/:id", async (req, res, next) => {
    const project = await db.project.findFirst({
      where: { id: req.params.id, ...visibility(res.locals.user) },
      include: {
        employees: { select: { id: true }, where: { disabled: false } },
      },
    });
    if (!project) return sendError(res, 404, "MISSING", "Project unavailable");
    res.locals.project = project;
    next();
  });

  router.post("/projects/:id/runs", async (req, res) => {
    if (res.locals.user.role === "CLIENT")
      return sendError(res, 403, "FORBIDDEN", "Staff only");
    if (adapter === "off")
      return sendError(res, 503, "OFF", "Drafting is not connected");
    const { transcript, invalid } = runInput.parse(req.body);
    if (invalid && adapter !== "fixture")
      return sendError(res, 400, "INVALID", "Fixture mode only");
    res
      .status(202)
      .json(
        await enqueue(
          db,
          res.locals.project,
          invalid ? "invalid fixture" : adapter,
          transcript,
        ),
      );
  });
  router.put("/projects/:id/runs/:runId", async (req, res) => {
    if (res.locals.user.role !== "ADMIN")
      return sendError(res, 403, "FORBIDDEN", "Admins only");
    const { action } = z
      .strictObject({ action: z.enum(["pause", "resume", "cancel"]) })
      .parse(req.body);
    if (!(await control(db, req.params.id, req.params.runId, action)))
      return sendError(res, 409, "STATE", "Run unavailable or state changed");
    res.sendStatus(204);
  });

  router.get("/projects/:id/runs/:runId/events", async (req, res) => {
    let position = 0;
    let previous = "";
    while (!res.destroyed) {
      const run = await db.run.findFirst({
        where: {
          id: req.params.runId,
          projectId: req.params.id,
          project: visibility(res.locals.user),
        },
        select: {
          status: true,
          events: {
            where: { position: { gt: position } },
            orderBy: { position: "asc" },
          },
        },
      });
      const session = await db.session.findFirst({
        where: {
          id: res.locals.sessionId,
          expiresAt: { gt: new Date() },
          user: { disabled: false },
        },
      });
      if (!run || !session) {
        if (!res.headersSent) sendError(res, 404, "MISSING", "Run unavailable");
        else res.end();
        return;
      }
      if (!res.headersSent)
        res.type("text/event-stream").set("X-Accel-Buffering", "no");
      if (previous !== run.status || run.events.length)
        res.write("data: " + JSON.stringify(run) + "\n\n");
      previous = run.status;
      position = run.events.at(-1)?.position ?? position;
      if (!["RUNNING", "QUEUED"].includes(run.status)) {
        res.end();
        return;
      }
      await delay(700);
    }
  });

  router.post("/projects/:id/notes", async (req, res) => {
    const { kind, text } = z
      .strictObject({
        kind: z.enum(["HELP", "INSTRUCTION", "REQUIREMENTS"]),
        text: z.string().trim().min(1).max(4000),
      })
      .parse(req.body);
    const user: User = res.locals.user;
    if (
      kind !== "HELP" &&
      (kind === "REQUIREMENTS") !== (user.role === "CLIENT")
    )
      return sendError(res, 403, "FORBIDDEN", "Not allowed");
    if (kind === "HELP") await requestHelp(db, req.params.id, text, user.name);
    else
      await db.projectNote.create({
        data: { kind, text, author: user.name, projectId: req.params.id },
      });
    res.sendStatus(204);
  });
  router.put("/projects/:id/notes/:noteId", async (req, res) => {
    if (res.locals.user.role === "CLIENT")
      return sendError(res, 403, "FORBIDDEN", "Staff only");
    const { resolution } = z
      .strictObject({ resolution: z.string().trim().min(1).max(4000) })
      .parse(req.body);
    const saved = await db.projectNote.updateMany({
      where: {
        projectId: req.params.id,
        id: req.params.noteId,
        kind: "HELP",
        resolution: null,
      },
      data: { resolution, resolvedBy: res.locals.user.name },
    });
    if (!saved.count)
      return sendError(
        res,
        409,
        "STATE",
        "Request already resolved or unavailable",
      );
    res.sendStatus(204);
  });
  router.post(
    "/projects/:id/:channel",
    rateLimit({ windowMs: 60000, limit: 15 }),
    async (req, res) => {
      const user: User = res.locals.user;
      const project = res.locals.project;
      try {
        if (req.params.channel === "voice" && user.role === "CLIENT") {
          if (process.env.OPENAI_API_KEY)
            return res.json(await voiceSession(process.env.OPENAI_API_KEY));
        } else if (
          req.params.channel === "video" &&
          user.role !== "ADMIN" &&
          project.employees.length
        ) {
          const { action } = z
            .strictObject({
              action: z.enum(["start", "join", "close"]).optional(),
            })
            .parse(req.body);
          const active = project.callUntil && project.callUntil > new Date();
          const client = user.role === "CLIENT";
          const where = {
            id: project.id,
            ...visibility(user),
            callUntil: project.callUntil,
            employees: {
              every: { id: { in: project.employees.map((p: User) => p.id) } },
              ...(!client ? { some: { id: user.id } } : {}),
            },
          };
          if (action === "close" && client) {
            await db.project.updateMany({ where, data: { callUntil: null } });
            return res.sendStatus(204);
          }
          if (process.env.DAILY_API_KEY) {
            if (!active && (!client || action !== "start"))
              return sendError(res, 409, "INACTIVE", "No open meeting");
            const until = active
              ? project.callUntil
              : new Date(Date.now() + 3600000);
            const result = await videoRoom(
              process.env.DAILY_API_KEY,
              project.id,
              project.employees.map((p: User) => p.id),
              user,
              until,
            );
            const saved = await db.project.updateMany({
              where: {
                ...where,
                AND: project.employees.map((p: User) => ({
                  employees: { some: { id: p.id, disabled: false } },
                })),
              },
              data: { callUntil: until },
            });
            if (!saved.count)
              return sendError(
                res,
                409,
                "CHANGED",
                "Meeting changed. Refresh to rejoin.",
              );
            return res.json({ ...result, callUntil: until });
          }
        } else return sendError(res, 403, "FORBIDDEN", "Call unavailable");
      } catch (error) {
        if (error instanceof z.ZodError) throw error;
        return sendError(
          res,
          502,
          "PROVIDER",
          "Unable to connect. Try again later.",
        );
      }
      sendError(res, 503, "OFF", "Provider not configured");
    },
  );

  router.post("/projects/:id/drafts/:draftId/review", async (req, res) => {
    const user: User = res.locals.user;
    if (user.role !== "CLIENT")
      return sendError(res, 403, "FORBIDDEN", "Clients only");
    const data = reviewInput.parse(req.body);
    const draft = await db.draft.findFirst({
      where: {
        id: req.params.draftId,
        projectId: req.params.id,
        project: { ownerId: user.id },
      },
    });
    if (!draft) return sendError(res, 404, "MISSING", "Draft unavailable");
    const saved = await db.review.createMany({
      data: [{ ...data, draftId: draft.id, reviewerId: user.id }],
      skipDuplicates: true,
    });
    if (!saved.count)
      return sendError(res, 409, "REVIEWED", "Version already reviewed");
    res.sendStatus(204);
  });
  return router;
}
