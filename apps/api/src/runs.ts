import type { PrismaClient } from "@sf/database";
import { generate, DraftError, type Model, type Log } from "./harness/index.js";

export async function executeRun(db: PrismaClient, id: string, model: Model) {
  let position = 0;

  const log: Log = async (kind, detail) => {
    await db.runEvent.create({
      data: { runId: id, position: ++position, kind, detail },
    });
  };

  try {
    const run = await db.run.findUniqueOrThrow({ where: { id } });
    const content = await generate(run, model, log);
    await db.$transaction(async (tx) => {
      // Serialize version allocation for simultaneous completions.
      await tx.$queryRaw`SELECT id FROM "Project" WHERE id=${run.projectId} FOR UPDATE`;
      const last = await tx.draft.findFirst({
        where: { projectId: run.projectId },
        orderBy: { version: "desc" },
      });
      const version = (last?.version ?? 0) + 1;
      await tx.run.update({
        where: { id, status: "RUNNING" },
        data: {
          status: "COMPLETED",
          events: {
            create: {
              position: position + 1,
              kind: "completed",
              detail: "Saved version " + version,
            },
          },
          draft: { create: { projectId: run.projectId, version, content } },
        },
      });
    });
  } catch (error) {
    await db.run.update({
      where: { id, status: "RUNNING" },
      data: {
        status: "FAILED",
        events: {
          create: {
            position: position + 1,
            kind: "failed",
            detail:
              error instanceof DraftError
                ? error.message
                : "Draft generation failed",
          },
        },
      },
    });
  }
}

export async function recoverInterruptedRuns(db: PrismaClient) {
  // A single local process owns all runs. A restart interrupts pending work.
  const interrupted = await db.run.findMany({
    where: { status: "RUNNING" },
    include: { events: { orderBy: { position: "desc" }, take: 1 } },
  });
  for (const run of interrupted) {
    await db.run.update({
      where: { id: run.id },
      data: {
        status: "FAILED",
        events: {
          create: {
            position: (run.events[0]?.position ?? 0) + 1,
            kind: "failed",
            detail: "Server restarted",
          },
        },
      },
    });
  }
}
