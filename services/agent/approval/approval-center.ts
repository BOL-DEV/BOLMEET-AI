import fs from "fs";
import path from "path";
import crypto from "crypto";

export type ApprovalActionType = 
  | "SLACK_POST" 
  | "ASSIGN_TASK" 
  | "UPDATE_MEMORY" 
  | "ESCALATE_RISK";

export interface ApprovalRequest {
  id: string;
  requestId: string;
  actionType: ApprovalActionType;
  description: string;
  confidence: number;
  status: "PENDING" | "APPROVED" | "REJECTED";
  affectedResources: string[];
  estimatedImpact: string;
  timestamp: string;
}

export class ApprovalCenter {
  private static instance: ApprovalCenter;
  private fileStore: string;
  private dataDir: string;

  private constructor() {
    this.dataDir = path.resolve(process.cwd(), "services/agent/data");
    this.fileStore = path.join(this.dataDir, "approvals.json");
    this.ensureStorageExists();
  }

  public static getInstance(): ApprovalCenter {
    if (!ApprovalCenter.instance) {
      ApprovalCenter.instance = new ApprovalCenter();
    }
    return ApprovalCenter.instance;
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
      console.error("[ApprovalCenter] Storage creation failed:", err);
    }
  }

  private loadQueue(): ApprovalRequest[] {
    this.ensureStorageExists();
    try {
      const data = fs.readFileSync(this.fileStore, "utf-8");
      return JSON.parse(data);
    } catch (_) {
      return [];
    }
  }

  private saveQueue(queue: ApprovalRequest[]): void {
    try {
      fs.writeFileSync(this.fileStore, JSON.stringify(queue, null, 2), "utf-8");
    } catch (err) {
      console.error("[ApprovalCenter] Save failed:", err);
    }
  }

  public submitRequest(
    requestId: string,
    actionType: ApprovalActionType,
    description: string,
    confidence: number,
    affectedResources: string[],
    estimatedImpact: string
  ): ApprovalRequest {
    const queue = this.loadQueue();
    const item: ApprovalRequest = {
      id: crypto.randomUUID(),
      requestId,
      actionType,
      description,
      confidence,
      status: "PENDING",
      affectedResources,
      estimatedImpact,
      timestamp: new Date().toISOString(),
    };
    queue.push(item);
    this.saveQueue(queue);
    console.log(`[ApprovalCenter] Submitted approval request [ID: ${item.id}] for action ${actionType}`);
    return item;
  }

  public approveAction(id: string): boolean {
    const queue = this.loadQueue();
    const idx = queue.findIndex(a => a.id === id);
    if (idx >= 0) {
      queue[idx].status = "APPROVED";
      this.saveQueue(queue);
      console.log(`[ApprovalCenter] Action APPROVED: ${id}`);
      return true;
    }
    return false;
  }

  public rejectAction(id: string): boolean {
    const queue = this.loadQueue();
    const idx = queue.findIndex(a => a.id === id);
    if (idx >= 0) {
      queue[idx].status = "REJECTED";
      this.saveQueue(queue);
      console.log(`[ApprovalCenter] Action REJECTED: ${id}`);
      return true;
    }
    return false;
  }

  public getPendingRequests(): ApprovalRequest[] {
    return this.loadQueue().filter(a => a.status === "PENDING");
  }

  public clearAll(): void {
    try {
      fs.writeFileSync(this.fileStore, JSON.stringify([], null, 2), "utf-8");
      console.log("[ApprovalCenter] Cleared all approval queue records.");
    } catch (_) {}
  }
}
export default ApprovalCenter;
