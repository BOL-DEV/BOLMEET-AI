import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendSlackUpdate } from "@/services/integrations/slack/slack-client";

/**
 * POST /api/meeting/slack
 * Dispatches the formatted meeting summary updates to the connected Slack channel.
 * Logs "TASK_SENT_TO_SLACK" activities for all tasks of this meeting.
 * Body: { "meetingId": "id" }
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { meetingId } = body;

    if (!meetingId) {
      return NextResponse.json({ error: "meetingId parameter is required" }, { status: 400 });
    }

    // 1. Fetch meeting & follow-up draft
    const meeting = await prisma.meeting.findUnique({
      where: { id: meetingId },
    });

    if (!meeting) {
      return NextResponse.json({ error: "Meeting not found" }, { status: 404 });
    }

    const followUp = await prisma.meetingFollowUp.findUnique({
      where: { meetingId },
    });

    if (!followUp || !followUp.slackContent) {
      return NextResponse.json({ 
        error: "No Slack communication summary has been generated for this meeting yet. Please rebuild the report." 
      }, { status: 400 });
    }

    // 2. Find the Slack integration configuration
    // Fall back to first organization if meeting has no organizationId
    const orgId = meeting.organizationId || (await prisma.organization.findFirst())?.id;
    
    let integration = null;
    if (orgId) {
      integration = await prisma.integration.findFirst({
        where: {
          organizationId: orgId,
          type: "SLACK",
          status: "CONNECTED",
        },
      });
    }

    // Default configuration if not connected (runs in mock mode)
    const config = integration ? integration.configuration : { channel: "#general", webhookUrl: null };

    // 3. Dispatch the message
    const dispatchResult = await sendSlackUpdate(followUp.slackContent, config);

    if (!dispatchResult.success) {
      throw new Error(dispatchResult.error || "Slack client failed to send message");
    }

    // 4. Log "TASK_SENT_TO_SLACK" task activities for all tasks associated with this meeting
    const tasks = await prisma.task.findMany({
      where: { meetingId },
    });

    if (tasks.length > 0) {
      await prisma.taskActivity.createMany({
        data: tasks.map((t) => ({
          taskId: t.id,
          action: "TASK_SENT_TO_SLACK",
        })),
      });
    }

    return NextResponse.json({
      status: "success",
      channel: dispatchResult.channel,
      isMock: dispatchResult.isMock,
      taskCount: tasks.length,
    });
  } catch (err: any) {
    console.error("[API Meeting Slack POST] Dispatch failed:", err);
    return NextResponse.json(
      { error: err.message || "Failed to post update to Slack workspace" },
      { status: 500 }
    );
  }
}
