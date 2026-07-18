import { initializeRegistry } from "../services/agent/registry/loader";
import { AgentOrchestrator } from "../services/agent/orchestrator/agent-orchestrator";
import { prisma } from "../lib/prisma";
import fs from "fs";
import path from "path";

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
  console.log("Testing Qwen Reasoning Orchestrator Brain");
  console.log("=========================================\n");

  // 1. Initialize tool registry
  console.log("1. Bootstrapping Registry...");
  const registry = initializeRegistry();
  console.log(`Tool registry is holding ${registry.getAllTools().length} standardized tools.\n`);

  // 2. Fetch test organization and meeting
  console.log("2. Resolving active tenant details...");
  const org = await prisma.organization.findFirst();
  if (!org) {
    console.error("FAIL: No organization found in database to run test.");
    return;
  }
  console.log(`Scoped to Organization: "${org.name}" (${org.id})`);

  const meeting = await prisma.meeting.findFirst({
    where: { organizationId: org.id },
  });

  if (meeting) {
    console.log(`Scoped to Meeting: "${meeting.title}" (${meeting.id})`);
  }

  // 3. Instantiate Orchestrator
  const orchestrator = new AgentOrchestrator();

  const context = {
    organizationId: org.id,
    meetingId: meeting?.id || "dummy-meeting-uuid",
  };

  // We query search + slack, which will trigger planning of SearchTool/MemoryTool and SlackTool!
  const query = "search organization memory for Q3 launch and send slack notification";

  console.log(`\n3. Sending complex goal to BOL Agent: "${query}"`);
  console.log("BOL is thinking, planning, and executing...");

  try {
    const outcome = await orchestrator.process(query, context);

    console.log("\n=========================================");
    console.log("Qwen Agent Reasoning Response Trace");
    console.log("=========================================");
    console.log(`Execution Success: ${outcome.success}`);
    console.log("\n--- Live Execution Progress Timeline ---");
    console.log(outcome.timeline);
    console.log("\n--- Thought Process ---");
    console.log(outcome.trace.thought);
    console.log("\n--- Plan Generated ---");
    console.log(JSON.stringify(outcome.trace.plan, null, 2));
    console.log("\n--- Final markdown Response ---");
    console.log(outcome.response);
    console.log("\n--- Validation Logs ---");
    console.log(outcome.trace.validationNotes);
    console.log("=========================================");

  } catch (err) {
    console.error("FAIL: Reasoning loop failed:", err);
  }
}

run();
