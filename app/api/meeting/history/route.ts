import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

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

    // 3. Map to client VisualContextItem format
    const visuals = captures.map((cap) => {
      const context = cap.visualContexts[0];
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

      return {
        id: cap.id,
        meetingId: cap.meetingId,
        imageUrl: cap.imageUrl,
        timestamp: cap.timestamp.toISOString(),
        description: context?.description || details.description,
        topics: (context?.topics as string[]) || details.topics,
        importantElements: details.importantElements || [],
        relatedDiscussion: details.relatedDiscussion || "",
      };
    });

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
    });
  } catch (err: any) {
    console.error("Failed to load meeting history: ", err);
    return NextResponse.json({ error: "Failed to load meeting history" }, { status: 500 });
  }
}
