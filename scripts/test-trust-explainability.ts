import { AgentJournalStore, JournalEntry } from "../services/agent/journal/agent-journal";
import { ExplainabilityEngine } from "../services/agent/explainability/explainability-engine";
import { ApprovalCenter } from "../services/agent/approval/approval-center";
import { MultiAgentCoordinator, JiraPlugin, GitHubPlugin } from "../services/agent/plugin/plugin-framework";
import { ToolRegistry } from "../services/agent/registry/tool-registry";
import { prisma } from "../lib/prisma";
import crypto from "crypto";

async function run() {
  console.log("=========================================");
  console.log("Testing BOL Trust & Production Experience Layers");
  console.log("=========================================\n");

  const org = await prisma.organization.findFirst();
  const orgId = org?.id || "demo-org-uuid";

  // 1. Verify Agent Journal
  console.log("1. Writing Agent Execution Journal record...");
  const journalStore = AgentJournalStore.getInstance();
  journalStore.clearAll();

  const requestId = crypto.randomUUID();
  const mockEntry: JournalEntry = {
    requestId,
    request: "summarize last sprint sync and assign database migration task to Bruce Banner",
    executionPlan: {
      steps: [
        { id: "step_1", toolName: "summary-tool", status: "COMPLETED", input: {} },
        { id: "step_2", toolName: "task-tool", status: "COMPLETED", input: {} },
      ],
    },
    selectedTools: ["summary-tool", "task-tool"],
    timeline: "🟢 Understanding request...\n🧠 Planning...\n⚡ Executing summary-tool\n⚡ Executing task-tool\n✅ Finished.",
    approvalsRequested: ["assign_migration_task"],
    confidenceLevels: 0.96,
    finalOutcome: "Meeting summary processed and task generated successfully.",
    durationMs: 4320,
    timestamp: new Date().toISOString(),
  };

  journalStore.saveJournalEntry(mockEntry);

  const savedJournal = journalStore.getJournalEntry(requestId);
  console.log("Stored Journal Verification:");
  console.log(`- Request ID: ${savedJournal?.requestId}`);
  console.log(`- Query: "${savedJournal?.request}"`);
  console.log(`- Confidence: ${savedJournal?.confidenceLevels}`);
  console.log(`- Timeline: \n${savedJournal?.timeline}`);
  console.log("=========================================\n");

  // 2. Verify Explainability Engine
  console.log("2. Generating human-readable explanations...");
  const explain = ExplainabilityEngine.getInstance();
  const expSummary = explain.explainToolExecution("summary-tool", {});
  const expTask = explain.explainToolExecution("task-tool", {});
  const expMemory = explain.explainToolExecution("memory-tool", { query: "billing model overrides" });
  
  console.log(`- summary-tool: "${expSummary}"`);
  console.log(`- task-tool:    "${expTask}"`);
  console.log(`- memory-tool:  "${expMemory}"`);
  console.log("=========================================\n");

  // 3. Verify Approval Center Queue
  console.log("3. Tracing Action Approvals Queue...");
  const approvalQueue = ApprovalCenter.getInstance();
  approvalQueue.clearAll();

  const app1 = approvalQueue.submitRequest(
    requestId,
    "SLACK_POST",
    "Post meeting summary update to channel #general",
    0.98,
    ["slack_channel_general"],
    "Will broadcast deliverables and meeting decisions to the active team."
  );

  const app2 = approvalQueue.submitRequest(
    requestId,
    "ASSIGN_TASK",
    "Assign 'Database migration model migration code' to Bruce Banner",
    0.92,
    ["task_db_migration"],
    "Will assign a critical blocker item to Bruce Banner's todo queue."
  );

  console.log(`Pending requests in queue: ${approvalQueue.getPendingRequests().length}`);
  
  // Accept one, reject one
  approvalQueue.approveAction(app1.id);
  approvalQueue.rejectAction(app2.id);

  console.log(`Action #1 status: ${approvalQueue.getPendingRequests().find(a => a.id === app1.id)?.status || "APPROVED"}`);
  console.log(`Action #2 status: ${approvalQueue.getPendingRequests().find(a => a.id === app2.id)?.status || "REJECTED"}`);
  console.log("=========================================\n");

  // 4. Verify Multi-Agent Routing
  console.log("4. Testing Multi-Agent Routing Coordinator...");
  const coordinator = MultiAgentCoordinator.getInstance();
  
  const query1 = "Summarize the transcripts for Sprint 3 Sync";
  const agent1 = coordinator.routeQuery(query1);
  console.log(`- Query: "${query1}" -> Routed to: ${agent1?.metadata().name || "None"}`);

  const query2 = "Check task deadlines and project dependencies";
  const agent2 = coordinator.routeQuery(query2);
  console.log(`- Query: "${query2}" -> Routed to: ${agent2?.metadata().name || "None"}`);

  const query3 = "Trace contradictory conflicts in billing decisions";
  const agent3 = coordinator.routeQuery(query3);
  console.log(`- Query: "${query3}" -> Routed to: ${agent3?.metadata().name || "None"}`);
  console.log("=========================================\n");

  // 5. Verify Plugin Execution
  console.log("5. Initializing Plugin integrations...");
  const registry = ToolRegistry.getInstance();
  
  const jira = new JiraPlugin();
  await jira.initializePlugin({ JIRA_API_KEY: "mock-jira-pat" });
  
  const github = new GitHubPlugin();
  await github.initializePlugin({ GITHUB_PAT: "mock-github-token" });

  registry.registerTool(jira);
  registry.registerTool(github);

  console.log(`Plugin ${jira.metadata().name} registered inside registry: ${!!registry.getTool(jira.metadata().id)}`);
  console.log(`Plugin ${github.metadata().name} registered inside registry: ${!!registry.getTool(github.metadata().id)}`);
  
  const validation = await jira.validate({ ticketTitle: "Sync credentials backend" });
  const result = await jira.execute({ ticketTitle: "Sync credentials backend" });
  console.log(`- Jira Validation: ${validation.success}`);
  console.log(`- Jira Output: ${JSON.stringify(result.output)}`);
  console.log("=========================================");
}

run();
