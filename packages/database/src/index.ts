import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/client.js";

export function createDatabase(connectionString: string) {
  const adapter = new PrismaPg({
    connectionString,
    connectionTimeoutMillis: 2000,
    query_timeout: 3000,
  });
  const client = new PrismaClient({ adapter });
  return {
    client,
    async check() {
      await client.$queryRaw`SELECT 1`;
    },
    close: () => client.$disconnect(),
  };
}
export type { PrismaClient, Prisma, User } from "./generated/client.js";
