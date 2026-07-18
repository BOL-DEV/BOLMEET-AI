import fs from "fs";
import path from "path";
import { ExecutionPlan } from "../types";

export interface JournalEntry {
  requestId: string;
  request: string;
  executionPlan: ExecutionPlan;
  selectedTools: string[];
  timeline: string;
  approvalsRequested: string[];
  confidenceLevels: number;
  finalOutcome: string;
  durationMs: number;
  timestamp: string;
}

export class AgentJournalStore {
  private static instance: AgentJournalStore;
  private fileStore: string;
  private dataDir: string;

  private constructor() {
    this.dataDir = path.resolve(process.cwd(), "services/agent/data");
    this.fileStore = path.join(this.dataDir, "journals.json");
    this.ensureStorageExists();
  }

  public static getInstance(): AgentJournalStore {
    if (!AgentJournalStore.instance) {
      AgentJournalStore.instance = new AgentJournalStore();
    }
    return AgentJournalStore.instance;
  }

  private ensureStorageExists(): void {
    try {
      if (!fs.existsSync(this.dataDir)) {
        fs.mkdirSync(this.dataDir, { recursive: true });
      }
      if (!fs.existsSync(this.fileStore)) {
        fs.writeFileSync(this.fileStore, JSON.stringify([], null, 2), "utf-8");
      }
    } catch (err) {
      console.error("[AgentJournalStore] Storage creation failed:", err);
    }
  }

  public saveJournalEntry(entry: JournalEntry): void {
    this.ensureStorageExists();
    try {
      const data = fs.readFileSync(this.fileStore, "utf-8");
      const entries: JournalEntry[] = JSON.parse(data);
      entries.push(entry);
      fs.writeFileSync(this.fileStore, JSON.stringify(entries, null, 2), "utf-8");
      console.log(`[AgentJournalStore] Stored execution journal for request: ${entry.requestId}`);
    } catch (err) {
      console.error("[AgentJournalStore] Error saving journal entry:", err);
    }
  }

  public getJournalEntry(requestId: string): JournalEntry | null {
    this.ensureStorageExists();
    try {
      const data = fs.readFileSync(this.fileStore, "utf-8");
      const entries: JournalEntry[] = JSON.parse(data);
      return entries.find(e => e.requestId === requestId) || null;
    } catch (err) {
      console.error("[AgentJournalStore] Error fetching journal entry:", err);
      return null;
    }
  }

  public getAllJournalEntries(): JournalEntry[] {
    this.ensureStorageExists();
    try {
      const data = fs.readFileSync(this.fileStore, "utf-8");
      return JSON.parse(data);
    } catch (err) {
      console.error("[AgentJournalStore] Error reading journal entries:", err);
      return [];
    }
  }

  public clearAll(): void {
    try {
      fs.writeFileSync(this.fileStore, JSON.stringify([], null, 2), "utf-8");
      console.log("[AgentJournalStore] Cleared all execution journal records.");
    } catch (err) {
      console.error("[AgentJournalStore] Clear failed:", err);
    }
  }
}
export default AgentJournalStore;
