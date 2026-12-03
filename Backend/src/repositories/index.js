import { PrismaRepository } from './prisma.js';

export async function createRepository() {
  // Prisma is deliberately an explicit adapter boundary; database failures are not hidden.
  const { PrismaClient } = await import('@prisma/client');
  const prisma = new PrismaClient();
  await prisma.$connect();
  return new PrismaRepository(prisma);
}
