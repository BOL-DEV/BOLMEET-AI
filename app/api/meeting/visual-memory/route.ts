import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/**
 * GET /api/meeting/visual-memory?meetingId=[id]
 * Retrieves the timeline of visual memories captured during this meeting's screenshare.
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const meetingId = searchParams.get("meetingId");

  if (!meetingId) {
    return NextResponse.json({ error: "meetingId is a required parameter" }, { status: 400 });
  }

  try {
    const visualMemories = await prisma.visualMemory.findMany({
      where: { meetingId },
      orderBy: { timestamp: "asc" },
    });

    return NextResponse.json({
      status: "success",
      visualMemories: visualMemories.map((v) => ({
        id: v.id,
        meetingId: v.meetingId,
        imageUrl: v.imageUrl,
        description: v.description,
        extractedText: v.extractedText,
        timestamp: v.timestamp.toISOString(),
        createdAt: v.createdAt.toISOString(),
      })),
    });
  } catch (err: any) {
    console.error("[API Visual Memory GET] Failed to fetch memories:", err);
    return NextResponse.json(
      { error: err.message || "Failed to retrieve visual memories list" },
      { status: 500 }
    );
  }
}
