import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { StorageGateway } from "@/services/storage/gateway/storage-gateway";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const meetingId = searchParams.get("meetingId");

  if (!meetingId) {
    return NextResponse.json({ error: "meetingId parameter is required" }, { status: 400 });
  }

  try {
    // 1. Fetch transcripts
    const transcripts = await prisma.transcript.findMany({
      where: { meetingId },
      orderBy: { createdAt: "asc" },
    });

    // 2. Fetch screen captures with visual contexts
    const captures = await prisma.screenCapture.findMany({
      where: { meetingId },
      orderBy: { timestamp: "asc" },
      include: {
        visualContexts: true,
      },
    });

    const memories = await prisma.visualMemory.findMany({
      where: { meetingId },
      orderBy: { timestamp: "asc" },
    });

    // 3. Fetch corresponding StorageObjects to generate secure signed URLs
    const storageObjects = await prisma.storageObject.findMany({
      where: {
        meetingId,
        category: "screenshot",
      },
    });

    // 4. Map to client VisualContextItem format with signed URLs
    const visuals = await Promise.all(
      captures.map(async (cap) => {
        const context = cap.visualContexts[0];
        const correlatedMemory = memories.find((m) => m.imageUrl === cap.imageUrl);

        let details = {
          description: "",
          topics: [] as string[],
          importantElements: [] as string[],
          relatedDiscussion: "",
        };

        try {
          details = JSON.parse(cap.analysis);
        } catch (err) {
          details.description = context?.description || "";
          details.topics = (context?.topics as string[]) || [];
        }

        // Resolve secure signed URL for the screenshot from StorageGateway
        let signedUrl = cap.imageUrl;
        const filename = cap.imageUrl.split("/").pop();
        const sObject = storageObjects.find((s) => s.fileName === filename);
        
        if (sObject) {
          try {
            signedUrl = await StorageGateway.getInstance().getSignedUrl(sObject.bucket, sObject.objectKey, 3600);
          } catch (signErr) {
            console.warn(`[History API] Failed to sign URL for screenshot key ${sObject.objectKey}:`, signErr);
          }
        }

        return {
          id: cap.id,
          meetingId: cap.meetingId,
          imageUrl: signedUrl,
          timestamp: cap.timestamp.toISOString(),
          description: correlatedMemory?.description || context?.description || details.description,
          topics: (context?.topics as string[]) || details.topics,
          importantElements: details.importantElements || [],
          relatedDiscussion: correlatedMemory?.description 
            ? `OCR Text: "${correlatedMemory.extractedText.slice(0, 100)}..."`
            : details.relatedDiscussion || "",
        };
      })
    );

    return NextResponse.json({
      transcripts: transcripts.map((t) => ({
        id: t.id,
        speakerName: t.speakerName,
        content: t.content,
        startTime: t.startTime,
        endTime: t.endTime,
        confidence: t.confidence,
        createdAt: t.createdAt.toISOString(),
      })),
      visuals,
      memories: memories.map((m) => ({
        id: m.id,
        imageUrl: m.imageUrl,
        description: m.description,
        extractedText: m.extractedText,
        timestamp: m.timestamp.toISOString(),
      })),
    });
  } catch (err: any) {
    console.error("Failed to load meeting history: ", err);
    return NextResponse.json({ error: "Failed to load meeting history" }, { status: 500 });
  }
}
