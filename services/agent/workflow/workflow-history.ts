import fs from "fs";
import path from "path";
import { ExecutionPlan } from "../types";
import { PlatformEventPayload } from "../events/event-types";

export interface WorkflowRun {
  workflowId: string;
  triggerEvent: PlatformEventPayload;
  plan: ExecutionPlan;
  executedTools: string[];
  durationMs: number;
  status: "RUNNING" | "COMPLETED" | "FAILED";
  resultSummary: string;
  retryCount: number;
  timestamp: string;
}

export interface InboxItem {
  id: string;
  title: string;
  description: string;
  relatedMeetingId: string | null;
  timestamp: string;
  suggestedActions: string[];
}

export class WorkflowHistoryStore {
  private static instance: WorkflowHistoryStore;
  private dataDir: string;
  private workflowsFile: string;
  private inboxFile: string;

  private constructor() {
    this.dataDir = path.resolve(process.cwd(), "services/agent/data");
    this.workflowsFile = path.join(this.dataDir, "workflows.json");
    this.inboxFile = path.join(this.dataDir, "inbox.json");
    this.ensureStorageExists();
  }

  public static getInstance(): WorkflowHistoryStore {
    if (!WorkflowHistoryStore.instance) {
      WorkflowHistoryStore.instance = new WorkflowHistoryStore();
    }
    return WorkflowHistoryStore.instance;
  }

  private ensureStorageExists(): void {
    try {
      if (!fs.existsSync(this.dataDir)) {
        fs.mkdirSync(this.dataDir, { recursive: true });
      }
      if (!fs.existsSync(this.workflowsFile)) {
        fs.writeFileSync(this.workflowsFile, JSON.stringify([], null, 2), "utf-8");
      }
      if (!fs.existsSync(this.inboxFile)) {
        fs.writeFileSync(this.inboxFile, JSON.stringify([], null, 2), "utf-8");
      }
    } catch (err) {
      console.error("[WorkflowHistoryStore] Storage creation failed:", err);
    }
  }

  // Workflows CRUD
  public saveWorkflowRun(run: WorkflowRun): void {
    this.ensureStorageExists();
    try {
      const data = fs.readFileSync(this.workflowsFile, "utf-8");
      const runs: WorkflowRun[] = JSON.parse(data);
      
      const existingIdx = runs.findIndex(r => r.workflowId === run.workflowId);
      if (existingIdx >= 0) {
        runs[existingIdx] = run;
      } else {
        runs.push(run);
      }
      
      fs.writeFileSync(this.workflowsFile, JSON.stringify(runs, null, 2), "utf-8");
      console.log(`[WorkflowHistoryStore] Saved workflow run: ${run.workflowId} (Status: ${run.status})`);
    } catch (err) {
      console.error("[WorkflowHistoryStore] Error saving workflow run:", err);
    }
  }

  public getWorkflowRun(workflowId: string): WorkflowRun | null {
    this.ensureStorageExists();
    try {
      const data = fs.readFileSync(this.workflowsFile, "utf-8");
      const runs: WorkflowRun[] = JSON.parse(data);
      return runs.find(r => r.workflowId === workflowId) || null;
    } catch (err) {
      console.error("[WorkflowHistoryStore] Error fetching workflow run:", err);
      return null;
    }
  }

  public getAllWorkflowRuns(): WorkflowRun[] {
    this.ensureStorageExists();
    try {
      const data = fs.readFileSync(this.workflowsFile, "utf-8");
      return JSON.parse(data);
    } catch (err) {
      console.error("[WorkflowHistoryStore] Error reading workflow runs:", err);
      return [];
    }
  }

  // Inbox CRUD
  public saveInboxItem(item: InboxItem): void {
    this.ensureStorageExists();
    try {
      const data = fs.readFileSync(this.inboxFile, "utf-8");
      const items: InboxItem[] = JSON.parse(data);
      items.push(item);
      fs.writeFileSync(this.inboxFile, JSON.stringify(items, null, 2), "utf-8");
      console.log(`[WorkflowHistoryStore] Added Inbox notification: "${item.title}"`);
    } catch (err) {
      console.error("[WorkflowHistoryStore] Error saving inbox item:", err);
    }
  }

  public getInboxItems(): InboxItem[] {
    this.ensureStorageExists();
    try {
      const data = fs.readFileSync(this.inboxFile, "utf-8");
      return JSON.parse(data);
    } catch (err) {
      console.error("[WorkflowHistoryStore] Error reading inbox items:", err);
      return [];
    }
  }

  public clearAll(): void {
    try {
      fs.writeFileSync(this.workflowsFile, JSON.stringify([], null, 2), "utf-8");
      fs.writeFileSync(this.inboxFile, JSON.stringify([], null, 2), "utf-8");
      console.log("[WorkflowHistoryStore] Cleared all persistent workflow history & inbox items.");
    } catch (err) {
      console.error("[WorkflowHistoryStore] Clear failed:", err);
    }
  }
}
export default WorkflowHistoryStore;
