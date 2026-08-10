import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";
import { generateAndSaveReport } from "@/services/ai/agents/report-agent";

/**
 * GET /api/meeting/report?meetingId=[id]
 * Retrieves the generated meeting report. If it doesn't exist yet, it returns a "generating" status.
 * Enforces strict authorization checking for private/executive meetings.
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const meetingId = searchParams.get("meetingId");

  if (!meetingId) {
    return NextResponse.json({ error: "meetingId parameter is required" }, { status: 400 });
  }

  try {
    const meeting = await prisma.meeting.findUnique({
      where: { id: meetingId },
    });

    if (!meeting) {
      return NextResponse.json({ error: "Meeting not found" }, { status: 404 });
    }

    // Enforce strict access control for private executive meetings
    if (meeting.isPrivate) {
      const session = await auth();
      const userId = session?.user?.id;
      if (!userId) {
        return NextResponse.json({ error: "Unauthorized: Private meeting" }, { status: 401 });
      }

      const isHost = meeting.hostId === userId;
      let isAuthorized = isHost;

      if (!isAuthorized && meeting.organizationId) {
        const membership = await prisma.membership.findUnique({
          where: {
            userId_organizationId: {
              userId,
              organizationId: meeting.organizationId,
            },
          },
        });
        if (membership?.role === "ADMIN") {
          isAuthorized = true;
        }
      }

      if (!isAuthorized) {
        return NextResponse.json({ error: "Forbidden: Access to private executive meeting report is denied" }, { status: 403 });
      }
    }

    const report = await prisma.meetingReport.findUnique({
      where: { meetingId },
    });

    if (!report) {
      if (meeting.status !== "COMPLETED") {
        return NextResponse.json(
          { error: "Meeting has not concluded yet", code: "MEETING_ACTIVE" },
          { status: 400 }
        );
      }

      // Meeting is concluded but report isn't generated yet.
      // Trigger background report generation so it is resolved on subsequent polls.
      console.log(`[API Meeting Report GET] Triggering background generation for completed meeting ${meetingId}...`);
      generateAndSaveReport(meetingId).catch((bgErr) => {
        console.error(`[Background Report Generation Failed for ${meetingId}]:`, bgErr);
      });

      // Meeting is concluded but report isn't generated yet (or is currently generating in the background)
      return NextResponse.json({
        status: "generating",
        message: "AI Report is currently generating. Please check back in a few seconds.",
      });
    }

    return NextResponse.json({
      status: "success",
      report: {
        id: report.id,
        meetingId: report.meetingId,
        summary: report.summary,
        topics: report.topics,
        keyPoints: report.keyPoints,
        visualInsights: report.visualInsights,
        createdAt: report.createdAt,
      },
    });
  } catch (err: any) {
    console.error("[API Meeting Report GET] Failed to fetch report:", err);
    return NextResponse.json(
      { error: err.message || "Failed to retrieve meeting report" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/meeting/report
 * Manually triggers report generation. Use as a fallback if the background worker did not run.
 */
export async function POST(req: NextRequest) {
  try {
    const { meetingId } = await req.json();

    if (!meetingId) {
      return NextResponse.json({ error: "meetingId parameter is required" }, { status: 400 });
    }

    const meeting = await prisma.meeting.findUnique({
      where: { id: meetingId },
    });

    if (!meeting) {
      return NextResponse.json({ error: "Meeting not found" }, { status: 404 });
    }

    // Enforce access control on manual regeneration
    if (meeting.isPrivate) {
      const session = await auth();
      const userId = session?.user?.id;
      if (!userId) {
        return NextResponse.json({ error: "Unauthorized: Private meeting" }, { status: 401 });
      }

      const isHost = meeting.hostId === userId;
      let isAuthorized = isHost;

      if (!isAuthorized && meeting.organizationId) {
        const membership = await prisma.membership.findUnique({
          where: {
            userId_organizationId: {
              userId,
              organizationId: meeting.organizationId,
            },
          },
        });
        if (membership?.role === "ADMIN") {
          isAuthorized = true;
        }
      }

      if (!isAuthorized) {
        return NextResponse.json({ error: "Forbidden: Access to private executive meeting report is denied" }, { status: 403 });
      }
    }

    // Trigger report generation synchronously
    const reportData = await generateAndSaveReport(meetingId);

    const report = await prisma.meetingReport.findUnique({
      where: { meetingId },
    });

    return NextResponse.json({
      status: "success",
      report,
    });
  } catch (err: any) {
    console.error("[API Meeting Report POST] Failed to generate report:", err);
    return NextResponse.json(
      { error: err.message || "Failed to generate meeting report" },
      { status: 500 }
    );
  }
}
