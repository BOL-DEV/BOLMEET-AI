import { prisma } from "../../../lib/prisma";
import { retrieveOrganizationMemory } from "./organization-memory";

export interface MultiMeetingContext {
  organizationId: string;
  query: string;
  meetingsCount: number;
  decisionsCount: number;
  tasksCount: number;
  formattedMemories: string;
  formattedDecisions: string;
  formattedTasks: string;
}

export async function buildMultiMeetingContext(
  organizationId: string,
  query: string
): Promise<MultiMeetingContext> {
  // 1. Retrieve ranked semantic memories across meetings
  const rankedItems = await retrieveOrganizationMemory(organizationId, query, 5);
  const formattedMemories = rankedItems.map((item, idx) => 
    `Memory #${idx + 1} (${item.sourceType} | similarity: ${item.similarity.toFixed(2)} | score: ${item.finalScore.toFixed(2)}): ${item.content}`
  ).join("\n\n");

  // 2. Fetch all historical decisions for the organization
  const decisions = await prisma.decision.findMany({
    where: {
      meeting: {
        organizationId,
      },
    },
    include: {
      meeting: {
        select: { title: true },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 10,
  });

  const formattedDecisions = decisions.map((d, idx) => 
    `Decision #${idx + 1} (Meeting: ${d.meeting.title} | Status: ${d.status}): ${d.content} (Context: ${d.context})`
  ).join("\n");

  // 3. Fetch all historical tasks
  const tasks = await prisma.task.findMany({
    where: {
      meeting: {
        organizationId,
      },
    },
    include: {
      meeting: {
        select: { title: true },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 10,
  });

  const formattedTasks = tasks.map((t, idx) => 
    `Task #${idx + 1} (Meeting: ${t.meeting.title} | Assignee: ${t.assignedTo || "Unassigned"} | Status: ${t.status}): ${t.title} (Deadline: ${t.deadline || "None"})`
  ).join("\n");

  const meetingsCount = await prisma.meeting.count({ where: { organizationId } });
  const decisionsCount = await prisma.decision.count({
    where: { meeting: { organizationId } },
  });
  const tasksCount = await prisma.task.count({
    where: { meeting: { organizationId } },
  });

  return {
    organizationId,
    query,
    meetingsCount,
    decisionsCount,
    tasksCount,
    formattedMemories: formattedMemories || "No semantic memory references found.",
    formattedDecisions: formattedDecisions || "No decisions recorded yet.",
    formattedTasks: formattedTasks || "No tasks recorded yet.",
  };
}
export default buildMultiMeetingContext;
