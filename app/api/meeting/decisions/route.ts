import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/**
 * GET /api/meeting/decisions?meetingId=[id]
 * Retrieves all extracted decisions for a meeting.
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const meetingId = searchParams.get("meetingId");

  if (!meetingId) {
    return NextResponse.json({ error: "meetingId parameter is required" }, { status: 400 });
  }

  try {
    const decisions = await prisma.decision.findMany({
      where: { meetingId },
      orderBy: { createdAt: "asc" },
    });

    return NextResponse.json({
      status: "success",
      decisions: decisions.map((d) => ({
        id: d.id,
        meetingId: d.meetingId,
        content: d.content,
        context: d.context,
        madeBy: d.madeBy,
        timestamp: d.timestamp,
        confidence: d.confidence,
        status: d.status,
        createdAt: d.createdAt,
      })),
    });
  } catch (err: any) {
    console.error("[API Meeting Decisions GET] Failed to fetch decisions:", err);
    return NextResponse.json(
      { error: err.message || "Failed to retrieve meeting decisions" },
      { status: 500 }
    );
  }
}
