import type { PrismaClient } from "@sf/database";

export function requestHelp(
  db: PrismaClient,
  projectId: string,
  text: string,
  author: string,
) {
  return db.projectNote.create({
    data: { projectId, kind: "HELP", text, author },
  });
}

export async function enqueue(
  db: PrismaClient,
  project: { id: string; brief: string },
  adapter: string,
  transcript: string,
) {
  const notes = await db.projectNote.findMany({
    where: { projectId: project.id },
    orderBy: { createdAt: "asc" },
  });
  const context = notes.flatMap((note) =>
    note.kind === "HELP"
      ? note.resolution
        ? ["Decision: " + note.resolution]
        : []
      : [note.kind + ": " + note.text],
  );
  const latest = await db.draft.findFirst({
    where: { projectId: project.id },
    orderBy: { version: "desc" },
    select: { review: { select: { comment: true } } },
  });
  if (latest?.review?.comment)
    context.push("Client feedback: " + latest.review.comment);
  return db.run.create({
    data: {
      projectId: project.id,
      adapter,
      brief: [project.brief, ...context].join("\n"),
      transcript,
    },
    select: { id: true },
  });
}

export async function control(
  db: PrismaClient,
  projectId: string,
  id: string,
  action: "pause" | "resume" | "cancel",
) {
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Run" WHERE id=${id} FOR UPDATE`;
    const run = await tx.run.findFirst({
      where: { projectId, id },
      include: { _count: { select: { events: true } } },
    });
    if (!run) return false;
    const paused = run.status === "PAUSED";
    if (!paused && run.status !== "RUNNING" && run.status !== "QUEUED")
      return false;
    if (action !== "cancel" && paused !== (action === "resume")) return false;
    const status =
      action === "cancel"
        ? "CANCELLED"
        : action === "pause"
          ? "PAUSED"
          : "QUEUED";
    await tx.run.update({
      where: { id },
      data: {
        status,
        attempt: { increment: 1 },
        events: {
          create: {
            position: run._count.events + 1,
            kind: action,
            detail: action === "resume" ? "Requeued from saved inputs" : status,
          },
        },
      },
    });
    return true;
  });
}
