import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/**
 * GET /api/meeting/events?meetingId=[id]
 * Retrieves the log of all active meeting events (AI detections and connection logs) in chronological order.
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const meetingId = searchParams.get("meetingId");

  if (!meetingId) {
    return NextResponse.json({ error: "meetingId is a required parameter" }, { status: 400 });
  }

  try {
    const events = await prisma.meetingEvent.findMany({
      where: { meetingId },
      orderBy: { createdAt: "asc" },
    });

    return NextResponse.json({
      status: "success",
      events: events.map((e) => ({
        id: e.id,
        meetingId: e.meetingId,
        type: e.type,
        content: e.content,
        confidence: e.confidence,
        metadata: e.metadata,
        createdAt: e.createdAt.toISOString(),
      })),
    });
  } catch (err: any) {
    console.error("[API Meeting Events GET] Failed to fetch events:", err);
    return NextResponse.json(
      { error: err.message || "Failed to retrieve meeting events list" },
      { status: 500 }
    );
  }
}
