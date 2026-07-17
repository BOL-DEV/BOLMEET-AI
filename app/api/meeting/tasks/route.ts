import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/**
 * GET /api/meeting/tasks?meetingId=[id]
 * Retrieves all extracted action items/tasks for a meeting, including their history.
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const meetingId = searchParams.get("meetingId");

  if (!meetingId) {
    return NextResponse.json({ error: "meetingId parameter is required" }, { status: 400 });
  }

  try {
    const tasks = await prisma.task.findMany({
      where: { meetingId },
      include: {
        activities: {
          orderBy: { createdAt: "desc" }
        }
      },
      orderBy: { createdAt: "asc" },
    });

    return NextResponse.json({
      status: "success",
      tasks: tasks.map((t) => ({
        id: t.id,
        meetingId: t.meetingId,
        title: t.title,
        description: t.description,
        assignedTo: t.assignedTo,
        deadline: t.deadline,
        status: t.status,
        confidence: t.confidence,
        createdAt: t.createdAt,
        activities: t.activities.map(a => ({
          id: a.id,
          action: a.action,
          createdAt: a.createdAt,
        })),
      })),
    });
  } catch (err: any) {
    console.error("[API Meeting Tasks GET] Failed to fetch tasks:", err);
    return NextResponse.json(
      { error: err.message || "Failed to retrieve meeting tasks" },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/meeting/tasks
 * Updates an action item (e.g. status, assignee, deadline) and logs task activity.
 */
export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const { taskId, status, assignedTo, deadline } = body;

    if (!taskId) {
      return NextResponse.json({ error: "taskId parameter is required" }, { status: 400 });
    }

    const existingTask = await prisma.task.findUnique({
      where: { id: taskId },
    });

    if (!existingTask) {
      return NextResponse.json({ error: "Task not found" }, { status: 404 });
    }

    const updateData: any = {};
    const activitiesToCreate: any[] = [];

    // Track status change activity
    if (status !== undefined && status !== existingTask.status) {
      updateData.status = status;
      let action = "TASK_CREATED";
      if (status === "IN_PROGRESS") {
        action = "TASK_ASSIGNED";
      } else if (status === "DONE") {
        action = "TASK_COMPLETED";
      }
      activitiesToCreate.push({ action });
    }

    // Track assignment change activity
    if (assignedTo !== undefined && assignedTo !== existingTask.assignedTo) {
      updateData.assignedTo = assignedTo;
      if (assignedTo && !activitiesToCreate.some(a => a.action === "TASK_ASSIGNED")) {
        activitiesToCreate.push({ action: "TASK_ASSIGNED" });
      }
    }

    if (deadline !== undefined) {
      updateData.deadline = deadline;
    }

    // Transaction to update task and create activity entries
    const updatedTask = await prisma.$transaction(async (tx) => {
      const t = await tx.task.update({
        where: { id: taskId },
        data: updateData,
      });

      if (activitiesToCreate.length > 0) {
        await tx.taskActivity.createMany({
          data: activitiesToCreate.map(a => ({
            taskId,
            action: a.action,
          })),
        });
      }

      return tx.task.findUnique({
        where: { id: taskId },
        include: {
          activities: {
            orderBy: { createdAt: "desc" }
          }
        }
      });
    });

    return NextResponse.json({
      status: "success",
      task: updatedTask,
    });
  } catch (err: any) {
    console.error("[API Meeting Tasks PATCH] Failed to update task:", err);
    return NextResponse.json(
      { error: err.message || "Failed to update task status" },
      { status: 500 }
    );
  }
}

