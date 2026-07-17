const { PrismaClient } = require("@prisma/client");

async function main() {
  const prisma = new PrismaClient();
  try {
    console.log("[Bootstrap] Enabling pgvector extension in database...");
    await prisma.$executeRawUnsafe("CREATE EXTENSION IF NOT EXISTS vector;");
    console.log("[Bootstrap] SUCCESS: pgvector extension is enabled!");
  } catch (error) {
    console.error("[Bootstrap] ERROR enabling pgvector extension:", error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
