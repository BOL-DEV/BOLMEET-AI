import { prisma } from "../../../lib/prisma";
import { generateEmbedding } from "../../ai/memory/embeddings";

export interface RankedMemoryItem {
  content: string;
  sourceType: string;
  metadata: any;
  similarity: number;
  recencyFactor: number;
  sourceWeight: number;
  finalScore: number;
  createdAt: Date;
}

/**
 * Retrieves and ranks organization-wide meeting memories with multi-dimensional criteria.
 */
export async function retrieveOrganizationMemory(
  organizationId: string,
  query: string,
  limit: number = 8
): Promise<RankedMemoryItem[]> {
  try {
    const queryEmbedding = await generateEmbedding(query);
    const vectorString = `[${queryEmbedding.join(",")}]`;

    console.log(`[Org Memory] Tracing semantic index in tenant: ${organizationId}`);

    // Query memories along with creation timestamps and calculated similarity
    const results: any[] = await prisma.$queryRawUnsafe(`
      SELECT 
        "id",
        "content", 
        "sourceType", 
        "metadata",
        "createdAt",
        (1 - ("embedding" <=> $1::vector))::float AS "similarity"
      FROM "MeetingMemory"
      WHERE "organizationId" = $2
      ORDER BY "embedding" <=> $1::vector ASC
      LIMIT 30
    `, 
      vectorString, 
      organizationId
    );

    const now = new Date();
    const rankedItems: RankedMemoryItem[] = results.map(r => {
      const similarity = typeof r.similarity === "number" ? r.similarity : 0.0;
      const createdAt = new Date(r.createdAt || now);
      
      // Calculate recency decay factor (e.g. 2% drop per day)
      const diffMs = Math.max(0, now.getTime() - createdAt.getTime());
      const diffDays = diffMs / (1000 * 60 * 60 * 24);
      const recencyFactor = Math.exp(-diffDays * 0.02);

      // Define source weights
      let sourceWeight = 1.0;
      if (r.sourceType === "DECISION") sourceWeight = 1.25;
      else if (r.sourceType === "TASK") sourceWeight = 1.15;
      else if (r.sourceType === "SUMMARY") sourceWeight = 1.0;
      else if (r.sourceType === "TRANSCRIPT") sourceWeight = 0.8;

      const finalScore = similarity * recencyFactor * sourceWeight;

      return {
        content: r.content,
        sourceType: r.sourceType,
        metadata: typeof r.metadata === "string" ? JSON.parse(r.metadata) : r.metadata,
        createdAt,
        similarity,
        recencyFactor,
        sourceWeight,
        finalScore,
      };
    });

    // Sort by calculated multidimensional ranking score descending
    rankedItems.sort((a, b) => b.finalScore - a.finalScore);

    return rankedItems.slice(0, limit);
  } catch (err) {
    console.error("[Org Memory] Error retrieving multi-meeting memory:", err);
    return [];
  }
}
