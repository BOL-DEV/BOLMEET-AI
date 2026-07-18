import { prisma } from "../lib/prisma";
import { 
  retrieveOrganizationMemory, 
  RankedMemoryItem 
} from "../services/agent/intelligence/organization-memory";
import { 
  retrieveProjectHistory, 
  retrieveDecisionTimeline, 
  retrieveParticipantHistory, 
  retrieveRelatedMeetings, 
  detectConflicts 
} from "../services/agent/intelligence/knowledge-index";
import fs from "fs";
import path from "path";

// Load local environmental variables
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
  console.log("Testing BOL Persistent Organizational Intelligence");
  console.log("=========================================\n");

  // 1. Resolve Organization
  const org = await prisma.organization.findFirst();
  if (!org) {
    console.error("FAIL: No organization found to perform testing.");
    return;
  }
  console.log(`Tenant Context: "${org.name}" (${org.id})`);

  // 2. Fetch or create a meeting to link mock items
  let meeting = await prisma.meeting.findFirst({
    where: { organizationId: org.id },
  });

  if (!meeting) {
    const user = await prisma.user.findFirst();
    if (!user) {
      console.error("FAIL: No user found to host test meeting.");
      return;
    }
    meeting = await prisma.meeting.create({
      data: {
        organizationId: org.id,
        hostId: user.id,
        title: "Project Alpha Alignment Sync",
        meetingCode: "project-alpha-sync-test",
      },
    });
  }

  // 3. Inject mock contradictory decisions and duplicated tasks for testing
  console.log("\n1. Injecting test data overlay (decisions & tasks)...");

  const d1 = await prisma.decision.create({
    data: {
      meetingId: meeting.id,
      content: "Pricing model decision: Shift billing to flat monthly workspace SaaS subscription model.",
      context: "Sprint 3 Billing Review",
      madeBy: ["Sarah Jenkins"],
      timestamp: new Date().toISOString(),
      confidence: 0.95,
      status: "ACTIVE",
    },
  });

  const d2 = await prisma.decision.create({
    data: {
      meetingId: meeting.id,
      content: "Pricing model decision: Shift billing to per-minute usage credits model.",
      context: "Sprint 3 Pricing Sync",
      madeBy: ["Bruce Banner"],
      timestamp: new Date().toISOString(),
      confidence: 0.90,
      status: "ACTIVE",
    },
  });

  const t1 = await prisma.task.create({
    data: {
      meetingId: meeting.id,
      title: "Write Project Alpha API documentation",
      assignedTo: "Bruce Banner",
      confidence: 0.95,
      status: "TODO",
    },
  });

  const t2 = await prisma.task.create({
    data: {
      meetingId: meeting.id,
      title: "Write Project Alpha API documentation",
      assignedTo: "Sarah Jenkins",
      confidence: 0.92,
      status: "TODO",
    },
  });

  const yesterdayStr = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const tOverdue = await prisma.task.create({
    data: {
      meetingId: meeting.id,
      title: "Setup Project Alpha production release pipeline",
      assignedTo: "Bruce Banner",
      deadline: yesterdayStr,
      confidence: 0.98,
      status: "TODO",
    },
  });

  // 4. Test Semantic Memory retrieve
  console.log("\n2. Testing retrieveOrganizationMemory...");
  const memories = await retrieveOrganizationMemory(org.id, "billing models", 3);
  console.log(`Retrieved memories: ${memories.length}`);
  memories.forEach((m, i) => {
    console.log(`  Memory #${i + 1} (Score: ${m.finalScore.toFixed(3)} | Type: ${m.sourceType}): ${m.content}`);
  });

  // 5. Test Conflict Detection
  console.log("\n3. Running Conflict Detection Engine...");
  const conflicts = await detectConflicts(org.id);
  console.log(`Detected conflicts count: ${conflicts.length}`);
  conflicts.forEach(c => {
    console.log(`\n- [${c.conflictType}] Title: "${c.title}"`);
    console.log(`  Description: ${c.description}`);
    console.log(`  Action Recommendations: ${JSON.stringify(c.actionRecommendations)}`);
  });

  // 6. Test project history timeline
  console.log("\n4. Tracing Project Timeline ('Project Alpha')...");
  const timeline = await retrieveProjectHistory(org.id, "Project Alpha");
  console.log(`Timeline Milestones Traced: ${timeline.length}`);
  timeline.forEach(m => {
    console.log(`- Meeting: "${m.meetingTitle}"`);
    console.log(`  Tasks generated: ${JSON.stringify(m.tasks)}`);
    console.log(`  Decisions captured: ${JSON.stringify(m.decisions)}`);
  });

  // Clean up injected test items
  console.log("\n5. Cleaning up injected mock elements...");
  await prisma.decision.deleteMany({ where: { id: { in: [d1.id, d2.id] } } });
  await prisma.task.deleteMany({ where: { id: { in: [t1.id, t2.id, tOverdue.id] } } });
  console.log("Cleanup finished.");
  console.log("=========================================");
}

run();
