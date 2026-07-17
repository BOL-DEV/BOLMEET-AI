import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { generateAndSaveFollowUp } from "@/services/ai/agents/followup-agent";

/**
 * GET /api/meeting/followup?meetingId=[id]
 * Retrieves the generated follow-up formats for a meeting.
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const meetingId = searchParams.get("meetingId");

  if (!meetingId) {
    return NextResponse.json({ error: "meetingId parameter is required" }, { status: 400 });
  }

  try {
    const followUp = await prisma.meetingFollowUp.findUnique({
      where: { meetingId },
    });

    if (!followUp) {
      return NextResponse.json({
        status: "not_found",
        message: "No follow-up communication has been generated for this meeting yet.",
      });
    }

    return NextResponse.json({
      status: "success",
      followUp: {
        id: followUp.id,
        meetingId: followUp.meetingId,
        emailContent: followUp.emailContent,
        slackContent: followUp.slackContent,
        internalUpdate: followUp.internalUpdate,
        createdAt: followUp.createdAt,
      },
    });
  } catch (err: any) {
    console.error("[API Meeting FollowUp GET] Failed to fetch follow-up:", err);
    return NextResponse.json(
      { error: err.message || "Failed to retrieve meeting follow-up details" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/meeting/followup
 * Triggers manual regeneration of the follow-up draft (allows specifying a custom tone).
 * Body format: { "meetingId": "id", "tone": "Casual" }
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { meetingId, tone = "Professional" } = body;

    if (!meetingId) {
      return NextResponse.json({ error: "meetingId parameter is required in request body" }, { status: 400 });
    }

    console.log(`[API Meeting FollowUp POST] Manually regenerating follow-up for meeting ${meetingId} in tone: ${tone}...`);
    const followUp = await generateAndSaveFollowUp(meetingId, tone);

    return NextResponse.json({
      status: "success",
      followUp: {
        emailContent: followUp.emailSummary,
        slackContent: followUp.slackMessage,
        internalUpdate: followUp.internalUpdate,
      },
    });
  } catch (err: any) {
    console.error("[API Meeting FollowUp POST] Failed to regenerate follow-up:", err);
    return NextResponse.json(
      { error: err.message || "Failed to regenerate meeting follow-up" },
      { status: 500 }
    );
  }
}
