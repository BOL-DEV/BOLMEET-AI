import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/**
 * Endpoint for fetching specific meeting room details
 * GET /api/meetings?id=[meetingId] or GET /api/meetings?code=[meetingCode]
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  const code = searchParams.get("code");

  try {
    if (id) {
      const meeting = await prisma.meeting.findUnique({
        where: { id },
        include: {
          host: true,
        },
      });

      if (!meeting) {
        return NextResponse.json({ error: "Meeting not found" }, { status: 404 });
      }

      return NextResponse.json(meeting);
    }

    if (code) {
      const meeting = await prisma.meeting.findUnique({
        where: { meetingCode: code },
        include: {
          host: true,
        },
      });

      if (!meeting) {
        return NextResponse.json({ error: "Meeting not found" }, { status: 404 });
      }

      return NextResponse.json(meeting);
    }

    // List meetings if no params (standard listing, optional prep)
    const meetings = await prisma.meeting.findMany({
      include: {
        host: true,
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(meetings);
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Database query error" }, { status: 500 });
  }
}
