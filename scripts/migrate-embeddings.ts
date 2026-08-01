import { loadEnvConfig } from "@next/env";
loadEnvConfig(process.cwd());

import { PrismaClient } from "@prisma/client";
import { generateEmbedding } from "../services/ai/memory/embeddings";

const prisma = new PrismaClient();
const CONCURRENCY_LIMIT = 20;

async function run() {
  console.log("[Migration] Starting concurrency-pooled migration of MeetingMemory embeddings to Qwen space...");

  const memories = await prisma.meetingMemory.findMany({
    select: {
      id: true,
      content: true,
    },
  });

  console.log(`[Migration] Found ${memories.length} memories to re-embed.`);

  let completedCount = 0;
  
  // Use a concurrency pool to fetch embeddings
  const results = await promisePool(memories, CONCURRENCY_LIMIT, async (memory, idx) => {
    try {
      const newEmbedding = await generateEmbedding(memory.content);
      completedCount++;
      if (completedCount % 50 === 0 || completedCount === memories.length) {
        console.log(`[Migration] Generated embeddings for ${completedCount}/${memories.length} memories...`);
      }
      return { id: memory.id, embedding: newEmbedding };
    } catch (err: any) {
      console.error(`[Migration] Failed to generate embedding for memory ID: ${memory.id}. Error:`, err.message);
      return null;
    }
  });

  console.log("[Migration] Completed all embedding generations. Writing to database in batches...");

  const validResults = results.filter((r): r is { id: string; embedding: number[] } => r !== null);
  const WRITE_BATCH_SIZE = 50;

  for (let i = 0; i < validResults.length; i += WRITE_BATCH_SIZE) {
    const batch = validResults.slice(i, i + WRITE_BATCH_SIZE);
    console.log(`[Migration] Writing batch ${Math.floor(i / WRITE_BATCH_SIZE) + 1}/${Math.ceil(validResults.length / WRITE_BATCH_SIZE)} to DB...`);

    try {
      await prisma.$transaction(
        batch.map((res) => {
          return prisma.$executeRawUnsafe(`
            UPDATE "MeetingMemory"
            SET "embedding" = $1::vector
            WHERE "id" = $2
          `,
            `[${res.embedding.join(",")}]`,
            res.id
          );
        })
      );
    } catch (dbErr: any) {
      console.error(`[Migration] Failed to write batch starting at index ${i} to DB. Error:`, dbErr.message);
    }
  }

  console.log("[Migration] Migration completed successfully!");
}

async function promisePool<T, R>(
  items: T[],
  limit: number,
  fn: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  const results: R[] = [];
  let index = 0;

  const runNext = async (): Promise<void> => {
    if (index >= items.length) return;
    const currentIdx = index++;
    const item = items[currentIdx];
    const res = await fn(item, currentIdx);
    results[currentIdx] = res;
    await runNext();
  };

  const initialPromises: Promise<void>[] = [];
  for (let i = 0; i < Math.min(limit, items.length); i++) {
    initialPromises.push(runNext());
  }
  await Promise.all(initialPromises);
  return results;
}

run()
  .catch((err) => {
    console.error("[Migration] Fatal error running script:", err);
    process.exit(1);
  })
  .finally(() => {
    prisma.$disconnect();
  });
