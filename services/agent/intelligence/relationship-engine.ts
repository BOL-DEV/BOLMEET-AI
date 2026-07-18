import fs from "fs";
import path from "path";
import { prisma } from "../../../lib/prisma";

export interface DecisionRelation {
  decisionId: string;
  relatedTaskIds: string[];
  projectId?: string;
  revisionOfDecisionId?: string; // Links decision overrides/supersedes
}

export class RelationshipEngine {
  private static instance: RelationshipEngine;
  private fileStore: string;

  private constructor() {
    const dataDir = path.resolve(process.cwd(), "services/agent/data");
    this.fileStore = path.join(dataDir, "relations.json");
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    if (!fs.existsSync(this.fileStore)) {
      fs.writeFileSync(this.fileStore, JSON.stringify([], null, 2), "utf-8");
    }
  }

  public static getInstance(): RelationshipEngine {
    if (!RelationshipEngine.instance) {
      RelationshipEngine.instance = new RelationshipEngine();
    }
    return RelationshipEngine.instance;
  }

  // Load custom edges overlay
  private loadCustomRelations(): DecisionRelation[] {
    try {
      if (fs.existsSync(this.fileStore)) {
        return JSON.parse(fs.readFileSync(this.fileStore, "utf-8"));
      }
    } catch (_) {}
    return [];
  }

  // Save custom edges overlay
  private saveCustomRelations(relations: DecisionRelation[]): void {
    try {
      fs.writeFileSync(this.fileStore, JSON.stringify(relations, null, 2), "utf-8");
    } catch (err) {
      console.error("[RelationshipEngine] Failed saving relations overlay:", err);
    }
  }

  public addDecisionRevision(decisionId: string, revisionOfDecisionId: string): void {
    const list = this.loadCustomRelations();
    const idx = list.findIndex(r => r.decisionId === decisionId);
    if (idx >= 0) {
      list[idx].revisionOfDecisionId = revisionOfDecisionId;
    } else {
      list.push({ decisionId, relatedTaskIds: [], revisionOfDecisionId });
    }
    this.saveCustomRelations(list);
  }

  public getRevisionFor(decisionId: string): string | null {
    const list = this.loadCustomRelations();
    const item = list.find(r => r.decisionId === decisionId);
    return item?.revisionOfDecisionId || null;
  }

  /**
   * Links a Decision to its corresponding Tasks by searching for keyword overlaps or meeting references.
   */
  public async getDecisionTasks(decisionId: string): Promise<any[]> {
    const decision = await prisma.decision.findUnique({
      where: { id: decisionId },
    });
    if (!decision) return [];

    // 1. Fetch tasks created in the exact same meeting
    const sameMeetingTasks = await prisma.task.findMany({
      where: { meetingId: decision.meetingId },
    });

    // 2. Fetch tasks created under the same organization that have keyword overlaps
    const meeting = await prisma.meeting.findUnique({
      where: { id: decision.meetingId },
      select: { organizationId: true },
    });

    if (!meeting) return sameMeetingTasks;

    const allOrgTasks = await prisma.task.findMany({
      where: {
        meeting: {
          organizationId: meeting.organizationId,
        },
      },
    });

    const keywords = decision.content.toLowerCase().split(/\s+/).filter(w => w.length > 4);
    const keywordMatches = allOrgTasks.filter(task => {
      if (task.meetingId === decision.meetingId) return false; // already counted
      const text = `${task.title} ${task.description || ""}`.toLowerCase();
      return keywords.some(k => text.includes(k));
    });

    // Deduplicate and combine
    const taskMap = new Map<string, any>();
    for (const t of [...sameMeetingTasks, ...keywordMatches]) {
      taskMap.set(t.id, t);
    }
    return Array.from(taskMap.values());
  }

  /**
   * Resolves Project tag links for a task based on keyword matches (e.g. 'Project Alpha', 'Sprint 2').
   */
  public getTaskProject(task: { title: string; description?: string | null }): string {
    const text = `${task.title} ${task.description || ""}`.toLowerCase();
    const match = text.match(/project\s+(\w+)/i) || text.match(/sprint\s+(\d+)/i);
    return match ? match[0].toUpperCase() : "GENERAL";
  }

  /**
   * Fetches task lists and maps project ownership mapping.
   */
  public async getParticipantOwnershipHistory(organizationId: string, participantName: string): Promise<any[]> {
    const tasks = await prisma.task.findMany({
      where: {
        assignedTo: {
          mode: "insensitive",
          equals: participantName,
        },
        meeting: {
          organizationId,
        },
      },
      include: {
        meeting: {
          select: { title: true },
        },
      },
    });
    return tasks;
  }
}
export default RelationshipEngine;
