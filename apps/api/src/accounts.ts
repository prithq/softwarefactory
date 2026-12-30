import { randomUUID } from "node:crypto";
import { hash } from "@node-rs/argon2";
import type { Prisma, User } from "@sf/database";
import { z } from "zod";

export const credentials = z.strictObject({
  email: z.string().trim().toLowerCase().max(254).email(),
  password: z.string().min(1).max(256),
});

export const registration = credentials.extend({
  name: z.string().trim().min(1).max(80),
  password: z.string().min(6).max(256),
});

export async function createAccount(
  db: Prisma.TransactionClient,
  { name, email, password }: z.infer<typeof registration>,
  role: User["role"],
) {
  const passwordHash = await hash(password);
  const id = randomUUID();
  return db.user.create({
    data: {
      id,
      email,
      name,
      role,
      accounts: {
        create: {
          providerId: "credential",
          accountId: id,
          password: passwordHash,
        },
      },
    },
  });
}
