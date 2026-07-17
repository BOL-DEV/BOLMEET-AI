import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

/**
 * GET /api/chat/conversations?organizationId=[id]
 * Retrieves conversation history logs for the active user session.
 */
export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;
    const { searchParams } = new URL(req.url);
    const orgIdParam = searchParams.get("organizationId");

    // Fall back to first organization if organizationId is not provided
    let organizationId = orgIdParam;
    if (!organizationId || organizationId === "null" || organizationId === "undefined") {
      const defaultOrg = await prisma.membership.findFirst({
        where: { userId },
        select: { organizationId: true },
      });
      organizationId = defaultOrg?.organizationId || null;
    }

    if (!organizationId) {
      return NextResponse.json({ conversations: [] });
    }

    const conversations = await prisma.chatConversation.findMany({
      where: {
        organizationId,
        userId,
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ status: "success", conversations });
  } catch (err: any) {
    console.error("[API Conversations GET] Failed:", err);
    return NextResponse.json(
      { error: err.message || "Failed to retrieve conversation logs" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/chat/conversations
 * Creates a new chat conversation workspace for the user.
 */
export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;
    const body = await req.json();
    const { title, organizationId: orgIdParam } = body;

    // Resolve organization
    let organizationId = orgIdParam;
    if (!organizationId || organizationId === "null" || organizationId === "undefined") {
      const membership = await prisma.membership.findFirst({
        where: { userId },
        select: { organizationId: true },
      });
      organizationId = membership?.organizationId || null;
    }

    if (!organizationId) {
      // Create default org for user
      const user = await prisma.user.findUnique({ where: { id: userId } });
      const slug = `workspace-${userId.substring(0, 8)}`;
      const org = await prisma.$transaction(async (tx) => {
        const newOrg = await tx.organization.create({
          data: {
            name: `${user?.name || "My"}'s Workspace`,
            slug,
            ownerId: userId,
          },
        });
        await tx.membership.create({
          data: { userId, organizationId: newOrg.id, role: "ADMIN" },
        });
        return newOrg;
      });
      organizationId = org.id;
    }

    const conversation = await prisma.chatConversation.create({
      data: {
        title: title || "New Q&A Session",
        organizationId,
        userId,
      },
    });

    return NextResponse.json({ status: "success", conversation }, { status: 201 });
  } catch (err: any) {
    console.error("[API Conversations POST] Failed:", err);
    return NextResponse.json(
      { error: err.message || "Failed to create conversation" },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/chat/conversations?id=[id]
 * Deletes a chat conversation session.
 */
export async function DELETE(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "Conversation ID is required" }, { status: 400 });
    }

    const conversation = await prisma.chatConversation.findUnique({ where: { id } });

    if (!conversation || conversation.userId !== userId) {
      return NextResponse.json(
        { error: "Conversation not found or unauthorized" },
        { status: 404 }
      );
    }

    await prisma.chatConversation.delete({ where: { id } });

    return NextResponse.json({ status: "success", message: "Conversation deleted" });
  } catch (err: any) {
    console.error("[API Conversations DELETE] Failed:", err);
    return NextResponse.json(
      { error: err.message || "Failed to delete conversation" },
      { status: 500 }
    );
  }
}
