import { prisma } from "@/lib/prisma";
import { generateEmbedding } from "./embeddings";

export interface SearchResult {
  content: string;
  similarity: number;
  sourceType: string;
  metadata: {
    speaker?: string;
    timestamp?: string;
    meetingTitle?: string;
    sourceReference?: string;
  };
}

/**
 * Searches the organization's stored meeting memories based on semantic similarity.
 * Always filters queries by organizationId for security boundaries.
 */
export async function searchMemories(
  query: string,
  organizationId: string,
  limit: number = 5,
  userId?: string,
  userRole?: string
): Promise<SearchResult[]> {
  try {
    // 1. Generate query embedding vector (768 dimensions)
    const queryEmbedding = await generateEmbedding(query);
    const vectorString = `[${queryEmbedding.join(",")}]`;

    console.log(`[Memory Retrieval] Running semantic search in organization: ${organizationId} for query: "${query}"`);

    // Ensure fallback values if query is triggered outside session context (e.g. background pipeline)
    const resolvedUserId = userId || "";
    const resolvedUserRole = userRole || "MEMBER";

    // 2. Query DB using pgvector Cosine Distance operator <=>
    // Cosine similarity is calculated as: 1 - (embedding <=> queryVector)
    // Joins Meeting model to verify that private meetings are only retrieved for hosts or admins
    const results: any[] = await prisma.$queryRawUnsafe(`
      SELECT 
        m."content", 
        m."sourceType", 
        m."metadata",
        (1 - (m."embedding" <=> $1::vector))::float AS "similarity"
      FROM "MeetingMemory" m
      INNER JOIN "Meeting" mt ON m."meetingId" = mt."id"
      WHERE m."organizationId" = $2
        AND (
          mt."isPrivate" = FALSE 
          OR mt."hostId" = $4
          OR $5 = 'ADMIN'
        )
      ORDER BY m."embedding" <=> $1::vector ASC
      LIMIT $3
    `, 
      vectorString, 
      organizationId, 
      limit,
      resolvedUserId,
      resolvedUserRole
    );

    return results.map((r) => ({
      content: r.content,
      similarity: typeof r.similarity === "number" ? r.similarity : 0.0,
      sourceType: r.sourceType,
      metadata: typeof r.metadata === "string" ? JSON.parse(r.metadata) : r.metadata,
    }));
  } catch (error) {
    console.error("[Memory Retrieval] Semantic search query failed:", error);
    throw error;
  }
}
