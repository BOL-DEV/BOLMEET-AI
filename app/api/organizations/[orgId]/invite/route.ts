import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { sendInviteEmail } from "@/lib/email";

const inviteSchema = z.object({
  email: z.string().email("Invalid email address"),
  role: z.enum(["ADMIN", "MEMBER"]).default("MEMBER"),
});

/**
 * GET /api/organizations/[orgId]/invite
 * Returns pending invites for this organization (Admin only).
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

    // Verify admin membership
    const membership = await prisma.membership.findUnique({
      where: {
        userId_organizationId: { userId: session.user.id, organizationId: orgId },
      },
    });

    if (!membership || membership.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden: Admin access required." }, { status: 403 });
    }

    const invites = await prisma.organizationInvite.findMany({
      where: { organizationId: orgId, acceptedAt: null },
      include: { invitedBy: { select: { name: true, email: true } } },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ invites });
  } catch (err: any) {
    console.error("[GET invite] Error:", err);
    return NextResponse.json({ error: "Failed to load invites." }, { status: 500 });
  }
}

/**
 * POST /api/organizations/[orgId]/invite
 * Creates an invitation — sends email + returns invite link for copying.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ orgId: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { orgId } = await params;
    const body = await req.json();
    const parsed = inviteSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0].message },
        { status: 400 }
      );
    }

    const { email, role } = parsed.data;

    // Verify admin membership
    const membership = await prisma.membership.findUnique({
      where: {
        userId_organizationId: { userId: session.user.id, organizationId: orgId },
      },
    });

    if (!membership || membership.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden: Admin access required." }, { status: 403 });
    }

    // Fetch org + inviter info
    const [org, inviter] = await Promise.all([
      prisma.organization.findUnique({ where: { id: orgId } }),
      prisma.user.findUnique({ where: { id: session.user.id } }),
    ]);

    if (!org) {
      return NextResponse.json({ error: "Organization not found." }, { status: 404 });
    }

    // Check if user is already a member
    const existingMember = await prisma.user.findUnique({
      where: { email },
      include: {
        memberships: { where: { organizationId: orgId } },
      },
    });

    if (existingMember?.memberships?.length) {
      return NextResponse.json(
        { error: "This user is already a member of this organization." },
        { status: 409 }
      );
    }

    // Check for an existing pending invite
    const existingInvite = await prisma.organizationInvite.findFirst({
      where: { email, organizationId: orgId, acceptedAt: null },
    });

    if (existingInvite && existingInvite.expiresAt > new Date()) {
      // Return the existing invite link
      const inviteLink = `${process.env.NEXTAUTH_URL}/invite/${existingInvite.token}`;
      return NextResponse.json({
        success: true,
        inviteLink,
        message: "An active invite already exists for this email.",
      });
    }

    // Create invite (expires in 7 days)
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const invite = await prisma.organizationInvite.create({
      data: {
        organizationId: orgId,
        email,
        role,
        invitedById: session.user.id,
        expiresAt,
      },
    });

    const inviteLink = `${process.env.NEXTAUTH_URL}/invite/${invite.token}`;

    const skipEmail = req.nextUrl.searchParams.get("skipEmail") === "true";

    // Send invite email (non-blocking) if not skipped
    if (!skipEmail) {
      try {
        await sendInviteEmail({
          to: email,
          inviterName: inviter?.name || "A team member",
          orgName: org.name,
          token: invite.token,
        });
      } catch (emailErr) {
        console.error("[Invite] Email send failed (non-fatal):", emailErr);
      }
    }

    return NextResponse.json({ success: true, inviteLink, invite });
  } catch (err: any) {
    console.error("[POST invite] Error:", err);
    return NextResponse.json({ error: err.message || "Failed to create invitation." }, { status: 500 });
  }
}

/**
 * DELETE /api/organizations/[orgId]/invite
 * Cancels (deletes) a pending invitation (Admin only).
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
    const inviteId = searchParams.get("id");

    if (!inviteId) {
      return NextResponse.json({ error: "Invite ID is required." }, { status: 400 });
    }

    // Verify calling user is admin in this workspace
    const membership = await prisma.membership.findUnique({
      where: {
        userId_organizationId: { userId: session.user.id, organizationId: orgId },
      },
    });

    if (!membership || membership.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden: Admin access required." }, { status: 403 });
    }

    // Find the invite and verify it belongs to this org
    const invite = await prisma.organizationInvite.findUnique({
      where: { id: inviteId },
    });

    if (!invite || invite.organizationId !== orgId) {
      return NextResponse.json({ error: "Invitation not found in this workspace." }, { status: 404 });
    }

    // Delete the invite record
    await prisma.organizationInvite.delete({
      where: { id: inviteId },
    });

    return NextResponse.json({ success: true, message: "Invitation cancelled successfully." });
  } catch (err: any) {
    console.error("[DELETE invite] Error:", err);
    return NextResponse.json({ error: err.message || "Failed to cancel invitation." }, { status: 500 });
  }
}

