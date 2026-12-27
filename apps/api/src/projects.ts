import express from "express";
import { z } from "zod";
import type { PrismaClient, User } from "@sf/database";
import type { Model } from "./harness/index.js";
import { invalidFixture } from "./harness/fixture.js";
import { executeRun } from "./runs.js";
import { sendError } from "./errors.js";

const projectInput = z.strictObject({
  title: z.string().trim().min(1).max(120),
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
  if (user.role === "EMPLOYEE") return { employeeId: user.id };
  return {};
}

export function projectRoutes(db: PrismaClient, adapter: string, model: Model) {
  const router = express.Router();

  router.post("/projects", async (req, res) => {
    const user: User = res.locals.user;
    if (user.role !== "CLIENT")
      return sendError(res, 403, "FORBIDDEN", "Clients only");
    const data = projectInput.parse(req.body);
    res
      .status(201)
      .json(await db.project.create({ data: { ...data, ownerId: user.id } }));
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
        owner: true,
        employee: true,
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
            : false,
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

  router.put("/projects/:id/employee", async (req, res) => {
    if (res.locals.user.role !== "ADMIN")
      return sendError(res, 403, "FORBIDDEN", "Admin only");
    const { employeeId } = z
      .strictObject({ employeeId: z.string().nullable() })
      .parse(req.body);
    if (
      employeeId !== null &&
      !(await db.user.findFirst({
        where: { id: employeeId, role: "EMPLOYEE", account: { isNot: null } },
      }))
    )
      return sendError(res, 400, "INVALID", "Unknown employee");
    const changed = await db.project.updateMany({
      where: { id: req.params.id },
      data: { employeeId },
    });
    if (!changed.count)
      return sendError(res, 404, "MISSING", "Project unavailable");
    res.sendStatus(204);
  });

  router.post("/projects/:id/runs", async (req, res) => {
    const user: User = res.locals.user;
    if (user.role === "CLIENT")
      return sendError(res, 403, "FORBIDDEN", "Staff only");
    const { transcript, invalid } = runInput.parse(req.body);
    if (invalid && adapter !== "fixture")
      return sendError(res, 400, "INVALID", "Fixture mode only");
    const project = await db.project.findFirst({
      where: { id: req.params.id, ...visibility(user) },
    });
    if (!project) return sendError(res, 404, "MISSING", "Project unavailable");
    const run = await db.run.create({
      data: {
        projectId: project.id,
        brief: project.brief,
        transcript,
        adapter: invalid ? "invalid fixture" : adapter,
      },
    });
    void executeRun(db, run.id, invalid ? invalidFixture : model).catch(() =>
      console.error("Unable to persist run state", run.id),
    );
    res.status(202).json({ id: run.id });
  });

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
