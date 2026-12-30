import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/client.js";

export function createDatabase(connectionString: string) {
  const adapter = new PrismaPg({
    connectionString,
    connectionTimeoutMillis: 15000,
    query_timeout: 3000,
  });
  const client = new PrismaClient({
    adapter,
    // Allow a cold Neon connection to finish before Prisma abandons signup.
    transactionOptions: { maxWait: 20000, timeout: 15000 },
  });
  return {
    client,
    async check() {
      await client.$queryRaw`SELECT 1`;
    },
    close: () => client.$disconnect(),
  };
}
export type { PrismaClient, Prisma, User } from "./generated/client.js";
