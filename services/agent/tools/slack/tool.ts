import { Tool, ToolMetadata, ToolResult, AgentContext } from "../../types";
import { SlackInputSchema, SlackOutput } from "./schema";
import { prisma } from "@/lib/prisma";
import { sendSlackUpdate } from "../../../integrations/slack/slack-client";

export class SlackTool implements Tool {
  metadata(): ToolMetadata {
    return {
      id: "slack-tool",
      name: "Slack Tool",
      description: "Dispatches the formatted meeting summary updates and action items to the connected Slack channel for the organization.",
      category: "communication",
      version: "1.0.0",
      requiredInputs: ["meetingId"],
      estimatedCost: 1,
      executionType: "sync",
      supportedEvents: ["meeting.completed", "task.created"],
    };
  }

  async validate(inputs: Record<string, any>): Promise<{ success: boolean; errors?: string[] }> {
    const result = SlackInputSchema.safeParse(inputs);
    if (!result.success) {
      return {
        success: false,
        errors: result.error.issues.map(i => `${i.path.join(".")}: ${i.message}`),
      };
    }
    return { success: true };
  }

  async execute(inputs: Record<string, any>, context: AgentContext): Promise<ToolResult> {
    const startTimeMs = Date.now();
    console.log(`[SlackTool] Starting execution with inputs:`, inputs);

    const validation = await this.validate(inputs);
    if (!validation.success) {
      return {
        toolName: this.metadata().name,
        success: false,
        status: "ERROR",
        errorCode: "VALIDATION_FAILED",
        error: `Validation failed: ${validation.errors?.join(", ")}`,
        retryable: false,
        durationMs: Date.now() - startTimeMs,
      };
    }

    try {
      const { meetingId } = inputs;
      const meeting = await prisma.meeting.findUnique({
        where: { id: meetingId },
      });

      if (!meeting) {
        return {
          toolName: this.metadata().name,
          success: false,
          status: "ERROR",
          errorCode: "API_ERROR",
          error: `Meeting with ID ${meetingId} not found`,
          retryable: false,
          durationMs: Date.now() - startTimeMs,
        };
      }

      const followUp = await prisma.meetingFollowUp.findUnique({
        where: { meetingId },
      });

      if (!followUp || !followUp.slackContent) {
        return {
          toolName: this.metadata().name,
          success: false,
          status: "ERROR",
          errorCode: "API_ERROR",
          error: "No Slack communication summary has been generated for this meeting yet.",
          retryable: false,
          durationMs: Date.now() - startTimeMs,
        };
      }

      const orgId = meeting.organizationId || context.organizationId;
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

      const config = integration ? (integration.configuration as any) : { channel: "#general", webhookUrl: null };
      const dispatchResult = await sendSlackUpdate(followUp.slackContent, config);

      if (!dispatchResult.success) {
        throw new Error(dispatchResult.error || "Slack client failed to send message");
      }

      // Log task activities if any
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

      const output: SlackOutput = {
        success: true,
        channel: dispatchResult.channel || "#general",
        isMock: dispatchResult.isMock || false,
        taskCount: tasks.length,
      };

      console.log(`[SlackTool] Execution completed successfully in ${Date.now() - startTimeMs}ms`);
      return {
        toolName: this.metadata().name,
        success: true,
        status: "SUCCESS",
        output,
        durationMs: Date.now() - startTimeMs,
      };
    } catch (err: any) {
      console.error(`[SlackTool] Execution failed:`, err);
      return {
        toolName: this.metadata().name,
        success: false,
        status: "ERROR",
        errorCode: "API_ERROR",
        error: err.message || "Failed to post Slack notification",
        retryable: true,
        durationMs: Date.now() - startTimeMs,
      };
    }
  }

  serialize(): Record<string, any> {
    return {
      metadata: this.metadata(),
    };
  }
}
