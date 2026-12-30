import type { PrismaClient } from "@sf/database";
import { generate, DraftError, type Model, type Log } from "./harness/index.js";

export async function executeRun(db: PrismaClient, id: string, model: Model) {
  const run = await db.run.findUniqueOrThrow({
    where: { id },
    include: { _count: { select: { events: true } } },
  });
  let position = run._count.events;
  const where = { id, status: "RUNNING" as const, attempt: run.attempt };
  if (run.status !== "RUNNING") return;
  const abort = new AbortController();
  const monitor = setInterval(
    () =>
      void db.run
        .count({ where })
        .then((count) => {
          if (!count) abort.abort();
        })
        .catch(() => abort.abort()),
    500,
  );

  const log: Log = async (kind, detail) => {
    await db.run.update({
      where,
      data: { events: { create: { position: position + 1, kind, detail } } },
    });
    position++;
  };

  try {
    const content = await generate(
      run,
      (sources, history, signal) =>
        model(sources, history, AbortSignal.any([signal, abort.signal])),
      log,
    );
    await db.$transaction(async (tx) => {
      // Serialize version allocation for simultaneous completions.
      await tx.$queryRaw`SELECT id FROM "Project" WHERE id=${run.projectId} FOR UPDATE`;
      const last = await tx.draft.findFirst({
        where: { projectId: run.projectId },
        orderBy: { version: "desc" },
      });
      const version = (last?.version ?? 0) + 1;
      await tx.run.update({
        where,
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
    if (!(await db.run.count({ where }))) return;
    await db.run.update({
      where,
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
  } finally {
    clearInterval(monitor);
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
      where: { id: run.id, status: "RUNNING", attempt: run.attempt },
      data: {
        status: "FAILED",
        events: {
          create: {
            position: (run.events[0]?.position ?? 0) + 1,
            kind: "failed",
            detail: "Worker restarted",
          },
        },
      },
    });
  }
}
