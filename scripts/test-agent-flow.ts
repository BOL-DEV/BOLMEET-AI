import { initializeRegistry } from "../services/agent/registry/loader";
import { AgentOrchestrator } from "../services/agent/orchestrator/agent-orchestrator";
import { prisma } from "../lib/prisma";
import fs from "fs";
import path from "path";

// Programmatically load .env.local variables
try {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (fs.existsSync(envPath)) {
    const lines = fs.readFileSync(envPath, "utf-8").split("\n");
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
  console.warn("Could not load .env.local file programmatically");
}

async function run() {
  console.log("=========================================");
  console.log("Testing BOL Agent Planning & Execution Loop");
  console.log("=========================================\n");

  // 1. Initialize tool registry
  console.log("1. Initializing Tool Registry...");
  const registry = initializeRegistry();
  console.log(`Tool registry holds ${registry.getAllTools().length} tools.\n`);

  // 2. Fetch a valid organization and meeting to test with
  console.log("2. Fetching test data from database...");
  const org = await prisma.organization.findFirst();
  if (!org) {
    console.error("FAIL: No organization found in database to run test.");
    return;
  }
  console.log(`Found test organization: "${org.name}" (${org.id})`);

  const meeting = await prisma.meeting.findFirst({
    where: { organizationId: org.id },
  });

  if (!meeting) {
    console.warn("WARN: No meeting found in database for this organization. Running test with dummy meeting ID.");
  } else {
    console.log(`Found test meeting: "${meeting.title}" (${meeting.id})`);
  }

  // 3. Create Orchestrator
  const orchestrator = new AgentOrchestrator();

  const context = {
    organizationId: org.id,
    meetingId: meeting?.id || "dummy-meeting-uuid",
  };

  const query = "summarize meeting and detect decisions and extract tasks";

  console.log(`\n3. Sending user query: "${query}" to BOL Agent...`);
  try {
    const outcome = await orchestrator.process(query, context);

    console.log("\n=========================================");
    console.log("Agent Execution Completed!");
    console.log("=========================================");
    console.log(`Success: ${outcome.success}`);
    console.log("\n--- Reasoning Thought ---");
    console.log(outcome.trace.thought);
    console.log("\n--- Final markdown Response ---");
    console.log(outcome.response);
    console.log("--- Trace Validation ---");
    console.log(outcome.trace.validationNotes);
    console.log("=========================================");

  } catch (err) {
    console.error("FAIL: Agent loop failed during processing:", err);
  }
}

run();
