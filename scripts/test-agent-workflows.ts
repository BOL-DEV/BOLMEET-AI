import { EventBus } from "../services/agent/events/event-bus";
import { initializeSubscribers } from "../services/agent/events/subscribers";
import { WorkflowHistoryStore } from "../services/agent/workflow/workflow-history";
import { WorkflowRunner } from "../services/agent/workflow/workflow-runner";
import { ToolRegistry } from "../services/agent/registry/tool-registry";
import { initializeRegistry } from "../services/agent/registry/loader";
import { prisma } from "../lib/prisma";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { Tool, ToolResult } from "../services/agent/types";

// Programmatically load .env and .env.local variables
const loadEnvFile = (filePath: string) => {
  try {
    if (fs.existsSync(filePath)) {
      const lines = fs.readFileSync(filePath, "utf-8").split("\n");
      for (const line of lines) {
        const match = line.trim().match(/^([^#=]+)=(.*)$/);
        if (match) {
          const key = match[1].trim();
          let value = match[2].trim();
          if (value.startsWith('"') && value.endsWith('"')) {
            value = value.substring(1, value.length - 1);
          } else if (value.startsWith("'") && value.endsWith("'")) {
            value = value.substring(1, value.length - 1);
          }
          process.env[key] = value;
        }
      }
    }
  } catch (e) {
    console.warn(`Could not load ${filePath} programmatically`);
  }
};

loadEnvFile(path.resolve(process.cwd(), ".env"));
loadEnvFile(path.resolve(process.cwd(), ".env.local"));

async function run() {
  console.log("=========================================");
  console.log("Testing Autonomous Agent Workflows & Subsystems");
  console.log("=========================================\n");

  // 1. Setup registries and persistent history
  console.log("1. Setting up registry & storage...");
  initializeRegistry();
  initializeSubscribers();
  const historyStore = WorkflowHistoryStore.getInstance();
  historyStore.clearAll();

  // Load database metadata
  const org = await prisma.organization.findFirst();
  if (!org) {
    console.error("FAIL: No organization found in database to run workflow test.");
    return;
  }
  const meeting = await prisma.meeting.findFirst({
    where: { organizationId: org.id },
  });

  // 2. Publish meeting.completed event
  console.log("\n2. Simulating a 'meeting.completed' event...");
  const eventBus = EventBus.getInstance();
  await eventBus.publish({
    eventId: crypto.randomUUID(),
    eventType: "meeting.completed",
    organizationId: org.id,
    meetingId: meeting?.id || "dummy-meeting-uuid",
    timestamp: new Date().toISOString(),
  });

  // Check persistent history outcome
  const runs = historyStore.getAllWorkflowRuns();
  const inboxItems = historyStore.getInboxItems();

  console.log("\n=========================================");
  console.log("Persistent Storage Verification");
  console.log("=========================================");
  console.log(`Saved Workflow Runs Count: ${runs.length}`);
  if (runs.length > 0) {
    console.log(`- Run ID: ${runs[0].workflowId}`);
    console.log(`- Trigger Event: ${runs[0].triggerEvent.eventType}`);
    console.log(`- Execution Status: ${runs[0].status}`);
    console.log(`- Tool steps planned/executed: ${JSON.stringify(runs[0].executedTools)}`);
  }

  console.log(`\nBOL User Inbox Items Count: ${inboxItems.length}`);
  if (inboxItems.length > 0) {
    console.log(`- Notification Title: "${inboxItems[0].title}"`);
    console.log(`- Notification Description: "${inboxItems[0].description}"`);
    console.log(`- Suggested Actions: ${JSON.stringify(inboxItems[0].suggestedActions)}`);
  }
  console.log("=========================================\n");

  // 3. Test Workflow Runner transient error retry boundaries
  console.log("3. Testing Step Runner Tool Retry bounds...");
  let mockAttempts = 0;
  
  // Register a mock tool that fails on first attempt, but succeeds on retry (attempt = 1)
  const flakyTool: Tool = {
    metadata: () => ({
      id: "flaky-tool",
      name: "Flaky Tool",
      description: "Fails once, then succeeds.",
      category: "analysis",
      version: "1.0.0",
      requiredInputs: [],
      estimatedCost: 0,
      executionType: "sync",
      supportedEvents: [],
    }),
    validate: async () => ({ success: true }),
    execute: async (): Promise<ToolResult> => {
      mockAttempts++;
      if (mockAttempts < 2) {
        console.log("   [FlakyTool] Mimicking transient connectivity loss...");
        return { toolName: "flaky-tool", success: false, error: "Network timeout" };
      }
      console.log("   [FlakyTool] Succeeded on retry attempt.");
      return { toolName: "flaky-tool", success: true, output: { status: "OK" } };
    },
    serialize: () => ({}),
  };

  ToolRegistry.getInstance().registerTool(flakyTool);

  const runner = new WorkflowRunner();
  const flakyPlan = {
    steps: [
      {
        id: "step_flaky",
        toolName: "flaky-tool",
        status: "PENDING" as const,
        input: {},
        dependsOn: [],
      },
    ],
  };

  const runnerOutcome = await runner.executePlan(flakyPlan, { organizationId: org.id });
  console.log("\nRunner Retry Results:");
  console.log(`- Execution Logs Count: ${runnerOutcome.logs.length}`);
  console.log(`- Total Retries Attempted: ${runnerOutcome.retryCount}`);
  console.log(`- Final Step Status: ${flakyPlan.steps[0].status}`);
  console.log("=========================================");
}

run();
