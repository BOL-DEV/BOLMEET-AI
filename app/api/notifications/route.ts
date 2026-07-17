import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

/**
 * GET /api/notifications
 * Retrieves active notifications for the logged-in user.
 */
export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const notifications = await prisma.notification.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: "desc" },
      take: 20,
    });

    return NextResponse.json({ status: "success", notifications });
  } catch (err: any) {
    console.error("[GET /api/notifications] Error:", err);
    return NextResponse.json({ error: "Failed to retrieve notifications" }, { status: 500 });
  }
}

/**
 * PATCH /api/notifications
 * Marks specific notifications as read.
 */
export async function PATCH(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { notificationIds } = body;

    if (!Array.isArray(notificationIds)) {
      return NextResponse.json({ error: "notificationIds list is required" }, { status: 400 });
    }

    await prisma.notification.updateMany({
      where: {
        id: { in: notificationIds },
        userId: session.user.id,
      },
      data: { read: true },
    });

    return NextResponse.json({ status: "success" });
  } catch (err: any) {
    console.error("[PATCH /api/notifications] Error:", err);
    return NextResponse.json({ error: "Failed to update notifications" }, { status: 500 });
  }
}
