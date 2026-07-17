import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

/**
 * GET /api/organizations/[orgId]/members
 * Lists all members of an organization.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ orgId: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { orgId } = await params;

    // Verify the requester is a member of this org
    const requesterMembership = await prisma.membership.findUnique({
      where: {
        userId_organizationId: { userId: session.user.id, organizationId: orgId },
      },
    });

    if (!requesterMembership) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const memberships = await prisma.membership.findMany({
      where: { organizationId: orgId },
      include: {
        user: { select: { id: true, name: true, email: true, image: true } },
      },
      orderBy: { user: { name: "asc" } },
    });

    return NextResponse.json({
      members: memberships.map((m) => ({
        id: m.id,
        userId: m.userId,
        role: m.role,
        user: m.user,
      })),
    });
  } catch (err: any) {
    console.error("[GET members] Error:", err);
    return NextResponse.json({ error: "Failed to load members." }, { status: 500 });
  }
}

/**
 * DELETE /api/organizations/[orgId]/members?userId=[userId]
 * Removes a member from the organization (Admin only).
 */
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ orgId: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { orgId } = await params;
    const { searchParams } = new URL(req.url);
    const targetUserId = searchParams.get("userId");

    if (!targetUserId) {
      return NextResponse.json({ error: "userId is required." }, { status: 400 });
    }

    // Prevent self-removal
    if (targetUserId === session.user.id) {
      return NextResponse.json(
        { error: "You cannot remove yourself. Transfer ownership first." },
        { status: 400 }
      );
    }

    // Verify admin
    const adminMembership = await prisma.membership.findUnique({
      where: {
        userId_organizationId: { userId: session.user.id, organizationId: orgId },
      },
    });

    if (!adminMembership || adminMembership.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden: Admin access required." }, { status: 403 });
    }

    await prisma.membership.delete({
      where: {
        userId_organizationId: { userId: targetUserId, organizationId: orgId },
      },
    });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error("[DELETE member] Error:", err);
    return NextResponse.json({ error: "Failed to remove member." }, { status: 500 });
  }
}
