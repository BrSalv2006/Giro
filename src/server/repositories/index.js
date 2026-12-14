import { PrismaRepository } from "./prisma.js";

export async function createRepository() {
  // O Prisma atua como fronteira explícita de adaptação; falhas da base de dados não são ocultadas.
  const { PrismaClient } = await import("@prisma/client");
  const { PrismaPg } = await import("@prisma/adapter-pg");
  const url = new URL(process.env.DATABASE_URL);
  const sslMode = url.searchParams.get("sslmode");
  url.searchParams.delete("sslmode");
  const isLocal = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  // Em Node 26 + pg, remover sslmode da URL evita rejeição do certificado do pooler Supabase.
  const ssl = sslMode === "disable" || isLocal ? false : { rejectUnauthorized: false };
  const adapter = new PrismaPg({ connectionString: url.toString(), ssl });
  const prisma = new PrismaClient({ adapter });
  await prisma.$connect();
  return new PrismaRepository(prisma);
}
