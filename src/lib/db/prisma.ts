import { PrismaLibSql } from '@prisma/adapter-libsql';
import { PrismaClient } from '@/generated/prisma/client';
import { getDatabaseEnv } from '@/lib/env';

export interface PrismaClientOptions {
  url: string;
  authToken?: string;
}

export function createPrismaClient(options?: PrismaClientOptions): PrismaClient {
  const dbEnv = options ?? getDatabaseEnv();
  const adapter = new PrismaLibSql({
    url: dbEnv.url,
    ...(dbEnv.authToken ? { authToken: dbEnv.authToken } : {}),
  });

  return new PrismaClient({ adapter });
}

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

export function getPrisma(): PrismaClient {
  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = createPrismaClient();
  }
  return globalForPrisma.prisma;
}
