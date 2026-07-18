import { Tool, ToolMetadata, ToolResult, AgentContext } from "../../types";
import { SearchInputSchema, SearchOutput } from "./schema";
import { prisma } from "@/lib/prisma";

export class SearchTool implements Tool {
  metadata(): ToolMetadata {
    return {
      id: "search-tool",
      name: "Search Tool",
      description: "Performs standard text-based keyword matching search across all meetings and summaries in the organization.",
      category: "search",
      version: "1.0.0",
      requiredInputs: ["query"],
      estimatedCost: 1,
      executionType: "sync",
      supportedEvents: ["agent.query"],
    };
  }

  async validate(inputs: Record<string, any>): Promise<{ success: boolean; errors?: string[] }> {
    const result = SearchInputSchema.safeParse(inputs);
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
    console.log(`[SearchTool] Starting execution with inputs:`, inputs);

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

    const { query } = inputs;
    const organizationId = context.organizationId;

    if (!organizationId) {
      return {
        toolName: this.metadata().name,
        success: false,
        status: "ERROR",
        errorCode: "VALIDATION_FAILED",
        error: "Context organizationId is required to run keyword search",
        retryable: false,
        durationMs: Date.now() - startTimeMs,
      };
    }

    try {
      const meetings = await prisma.meeting.findMany({
        where: {
          organizationId,
          title: {
            contains: query,
            mode: "insensitive",
          },
        },
        select: { id: true, title: true, meetingCode: true, createdAt: true },
        take: 5,
      });

      const reports = await prisma.meetingReport.findMany({
        where: {
          meeting: {
            organizationId,
          },
          summary: {
            contains: query,
            mode: "insensitive",
          },
        },
        include: {
          meeting: {
            select: { id: true, title: true },
          },
        },
        take: 5,
      });

      const output: SearchOutput = {
        meetings,
        reports: reports.map(r => ({
          meetingId: r.meetingId,
          meetingTitle: r.meeting.title,
          summarySnippet: r.summary.substring(0, 200) + "...",
        })),
      };

      console.log(`[SearchTool] Execution completed successfully in ${Date.now() - startTimeMs}ms`);
      return {
        toolName: this.metadata().name,
        success: true,
        status: "SUCCESS",
        output,
        durationMs: Date.now() - startTimeMs,
      };
    } catch (err: any) {
      console.error(`[SearchTool] Execution failed:`, err);
      return {
        toolName: this.metadata().name,
        success: false,
        status: "ERROR",
        errorCode: "API_ERROR",
        error: err.message || "Failed to perform keyword search",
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
