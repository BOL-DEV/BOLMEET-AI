import { prisma } from "../../../lib/prisma";
import { RelationshipEngine } from "./relationship-engine";

export interface ConflictRecommendation {
  id: string;
  conflictType: "CONTRADICTION" | "DUPLICATION" | "BLOCKER";
  title: string;
  description: string;
  elements: string[];
  actionRecommendations: string[];
}

export async function retrieveProjectHistory(organizationId: string, projectId: string): Promise<any[]> {
  const engine = RelationshipEngine.getInstance();
  const meetings = await prisma.meeting.findMany({
    where: { organizationId },
    include: {
      tasks: true,
      decisions: true,
    },
    orderBy: { createdAt: "asc" },
  }) as any[];

  const milestones: any[] = [];
  for (const m of meetings) {
    const projectTasks = m.tasks.filter((t: any) => engine.getTaskProject(t) === projectId.toUpperCase());
    const matchTitle = m.title.toUpperCase().includes(projectId.toUpperCase());
    
    if (projectTasks.length > 0 || matchTitle) {
      milestones.push({
        meetingId: m.id,
        meetingTitle: m.title,
        startTime: m.startedAt || m.createdAt,
        tasks: projectTasks.map((t: any) => ({ id: t.id, title: t.title, status: t.status })),
        decisions: m.decisions.map((d: any) => ({ id: d.id, content: d.content })),
      });
    }
  }
  return milestones;
}

export async function retrieveDecisionTimeline(organizationId: string): Promise<any[]> {
  const decisions = await prisma.decision.findMany({
    where: {
      meeting: {
        organizationId,
      },
    },
    include: {
      meeting: {
        select: { title: true, startedAt: true, createdAt: true },
      },
    },
    orderBy: { createdAt: "asc" },
  }) as any[];

  return decisions.map(d => ({
    decisionId: d.id,
    content: d.content,
    context: d.context,
    meetingTitle: d.meeting?.title || "Unnamed Meeting",
    timestamp: d.timestamp,
    status: d.status,
    createdAt: d.createdAt,
  }));
}

export async function retrieveParticipantHistory(organizationId: string, participantName: string): Promise<any[]> {
  return RelationshipEngine.getInstance().getParticipantOwnershipHistory(organizationId, participantName);
}

export async function retrieveRelatedMeetings(meetingId: string): Promise<any[]> {
  const meeting = await prisma.meeting.findUnique({
    where: { id: meetingId },
    select: { organizationId: true, title: true },
  });
  if (!meeting) return [];

  const otherMeetings = await prisma.meeting.findMany({
    where: {
      organizationId: meeting.organizationId,
      id: { not: meetingId },
    },
  }) as any[];

  const currentWords = meeting.title.toLowerCase().split(/\s+/).filter(w => w.length > 4);
  const matched = otherMeetings.filter(om => {
    const titleText = om.title.toLowerCase();
    return currentWords.some(w => titleText.includes(w));
  });

  return matched.map(m => ({
    meetingId: m.id,
    title: m.title,
    startTime: m.startedAt || m.createdAt,
  }));
}

export async function detectConflicts(organizationId: string): Promise<ConflictRecommendation[]> {
  const recommendations: ConflictRecommendation[] = [];

  // 1. Contradiction detection: opposing decisions matching keywords
  const decisions = await prisma.decision.findMany({
    where: { meeting: { organizationId }, status: "ACTIVE" },
    include: { meeting: { select: { title: true } } },
  }) as any[];

  for (let i = 0; i < decisions.length; i++) {
    for (let j = i + 1; j < decisions.length; j++) {
      const d1 = decisions[i];
      const d2 = decisions[j];

      const text1 = d1.content.toLowerCase();
      const text2 = d2.content.toLowerCase();

      let isContradictory = false;
      let reason = "";

      if (text1.includes("pricing") && text2.includes("pricing")) {
        if (
          (text1.includes("flat") && text2.includes("per-minute")) ||
          (text1.includes("per-minute") && text2.includes("flat"))
        ) {
          isContradictory = true;
          reason = "Contradictory pricing models: Flat vs Per-Minute credit models.";
        }
      }

      if (isContradictory) {
        recommendations.push({
          id: `conflict_contradiction_${d1.id}_${d2.id}`,
          conflictType: "CONTRADICTION",
          title: "Contradictory Product Decisions",
          description: reason,
          elements: [d1.id, d2.id],
          actionRecommendations: [
            `Resolve conflicts between decisions in meetings "${d1.meeting?.title}" and "${d2.meeting?.title}"`,
            "Convene alignment sync to finalize pricing model.",
          ],
        });
      }
    }
  }

  // 2. Duplication detection: identical task titles with different assignees
  const tasks = await prisma.task.findMany({
    where: { meeting: { organizationId }, status: "TODO" },
    include: { meeting: { select: { title: true } } },
  }) as any[];

  for (let i = 0; i < tasks.length; i++) {
    for (let j = i + 1; j < tasks.length; j++) {
      const t1 = tasks[i];
      const t2 = tasks[j];

      const clean1 = t1.title.toLowerCase().trim();
      const clean2 = t2.title.toLowerCase().trim();

      if (clean1 === clean2 && t1.assignedTo !== t2.assignedTo) {
        recommendations.push({
          id: `conflict_duplication_${t1.id}_${t2.id}`,
          conflictType: "DUPLICATION",
          title: "Duplicate Task Assignment",
          description: `Identical task "${t1.title}" assigned to both "${t1.assignedTo || "Unassigned"}" and "${t2.assignedTo || "Unassigned"}"`,
          elements: [t1.id, t2.id],
          actionRecommendations: [
            `Consolidate tasks from "${t1.meeting?.title}" and "${t2.meeting?.title}"`,
            `Assign a single owner or merge work efforts.`,
          ],
        });
      }
    }
  }

  // 3. Blocker detection: overdue tasks
  const now = new Date();
  const overdueTasks = tasks.filter(t => {
    if (!t.deadline) return false;
    try {
      const deadlineDate = new Date(t.deadline);
      return deadlineDate.getTime() < now.getTime();
    } catch (_) {
      return false;
    }
  });

  for (const ot of overdueTasks) {
    recommendations.push({
      id: `conflict_blocker_${ot.id}`,
      conflictType: "BLOCKER",
      title: "Overdue Blocker Commitment",
      description: `Task "${ot.title}" assigned to "${ot.assignedTo || "Unassigned"}" is overdue past the deadline: ${ot.deadline}`,
      elements: [ot.id],
      actionRecommendations: [
        `Escalate deadline reminder for assignee "${ot.assignedTo || "Unassigned"}"`,
        "Assess if additional resource credits are required to clear blocker.",
      ],
    });
  }

  return recommendations;
}
export default detectConflicts;
