import { prisma } from "@/lib/prisma";
import { buildMeetingReportContext } from "../context/meeting-context";
import { chunkMeetingData } from "./chunking";
import { storeEmbedding } from "./embeddings";

/**
 * Memory Ingestion Pipeline.
 * Converts all structured outputs of a completed meeting (transcripts, summary report, 
 * decisions, tasks, visual context) into chunks, embeds them via Gemini text-embedding-004,
 * and stores them in PostgreSQL MeetingMemory table.
 */
export async function ingestMeetingMemories(meetingId: string): Promise<void> {
  try {
    console.log(`[Memory Ingestion] Starting memory indexing for meeting: ${meetingId}`);

    // 1. Fetch the meeting details using existing report context builder
    const reportContext = await buildMeetingReportContext(meetingId);

    // 2. Resolve organization boundary
    // If the meeting doesn't have an organization, use the first available organization or default
    const meeting = await prisma.meeting.findUnique({
      where: { id: meetingId },
    });
    
    let organizationId = meeting?.organizationId;
    if (!organizationId) {
      const defaultOrg = await prisma.organization.findFirst();
      organizationId = defaultOrg?.id;
    }

    if (!organizationId) {
      console.warn(`[Memory Ingestion] Ingestion skipped: No active organization found for boundary mapping.`);
      return;
    }

    // 3. Retrieve reports, decisions, tasks, and visual contexts
    const report = await prisma.meetingReport.findUnique({
      where: { meetingId },
    });

    const decisions = await prisma.decision.findMany({
      where: { meetingId },
    });

    const tasks = await prisma.task.findMany({
      where: { meetingId },
    });

    const visualContexts = await prisma.visualContext.findMany({
      where: { meetingId },
    });

    // 4. Delete existing memories for this meeting to prevent duplicates upon regeneration
    await prisma.$executeRawUnsafe(
      'DELETE FROM "MeetingMemory" WHERE "meetingId" = $1',
      meetingId
    );

    // 5. Build chunks
    const chunks = chunkMeetingData(reportContext.title, {
      summary: report?.summary,
      decisions,
      tasks,
      transcripts: reportContext.transcripts,
      visualContexts,
    });

    console.log(`[Memory Ingestion] Chunking complete. Generated ${chunks.length} chunks for indexing.`);

    // 6. Generate embeddings and store them (sequential processing to respect API rate limits)
    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      try {
        await storeEmbedding({
          organizationId,
          meetingId,
          content: chunk.content,
          sourceType: chunk.sourceType,
          metadata: chunk.metadata,
        });
      } catch (embErr) {
        console.error(`[Memory Ingestion] Failed to generate/store embedding for chunk #${i + 1}:`, embErr);
      }
    }

    console.log(`[Memory Ingestion] Ingestion complete. Indexed ${chunks.length} memories for meeting: ${meetingId}`);
  } catch (error) {
    console.error(`[Memory Ingestion] Memory ingestion pipeline failed for meeting ${meetingId}:`, error);
  }
}
