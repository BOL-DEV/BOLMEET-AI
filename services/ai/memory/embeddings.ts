import { prisma } from "@/lib/prisma";
import { randomUUID } from "crypto";

/**
 * Calls Gemini text-embedding-004 API to generate a 768-dimensional vector embedding for the input text.
 */
export async function generateEmbedding(text: string): Promise<number[]> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured in environment variables");
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent?key=${apiKey}`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "models/gemini-embedding-001",
      content: {
        parts: [
          {
            text: text,
          },
        ],
      },
      outputDimensionality: 768,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error("[Embedding Service] API request failed:", errorText);
    throw new Error(`Embedding API request failed: ${errorText}`);
  }

  const data = await response.json();
  const vector = data.embedding?.values;

  if (!vector || !Array.isArray(vector) || vector.length !== 768) {
    throw new Error(`Invalid embedding response: Expected 768 dimensions, got ${vector?.length || 0}`);
  }

  return vector;
}

export interface StoreMemoryInput {
  organizationId: string;
  meetingId?: string | null;
  content: string;
  sourceType: string;
  metadata: any;
}

/**
 * Stores a text memory and its calculated vector embedding to PostgreSQL.
 * Uses a raw SQL insert query to ensure compatibility with pgvector.
 */
export async function storeEmbedding(input: StoreMemoryInput): Promise<void> {
  const embedding = await generateEmbedding(input.content);
  const id = randomUUID();
  const meetingId = input.meetingId || null;
  const createdAt = new Date();

  console.log(`[Embedding Service] Storing semantic memory block for organization: ${input.organizationId}`);

  await prisma.$executeRawUnsafe(`
    INSERT INTO "MeetingMemory" ("id", "organizationId", "meetingId", "content", "embedding", "sourceType", "metadata", "createdAt")
    VALUES ($1, $2, $3, $4, $5::vector, $6, $7::json, $8)
  `,
    id,
    input.organizationId,
    meetingId,
    input.content,
    `[${embedding.join(",")}]`,
    input.sourceType,
    JSON.stringify(input.metadata),
    createdAt
  );
}
