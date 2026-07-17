import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

/**
 * GET /api/invite/[token]
 * Returns invite details (org name, inviter) for the invitation preview page.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;
    const invite = await prisma.organizationInvite.findUnique({
      where: { token },
      include: {
        organization: { select: { name: true, slug: true } },
        invitedBy: { select: { name: true, email: true, image: true } },
      },
    });

    if (!invite) {
      return NextResponse.json({ error: "Invitation not found." }, { status: 404 });
    }

    if (invite.expiresAt < new Date()) {
      return NextResponse.json({ error: "This invitation has expired." }, { status: 410 });
    }

    if (invite.acceptedAt) {
      return NextResponse.json({ error: "This invitation has already been accepted." }, { status: 410 });
    }

    return NextResponse.json({
      invite: {
        email: invite.email,
        role: invite.role,
        expiresAt: invite.expiresAt,
        organization: invite.organization,
        invitedBy: invite.invitedBy,
      },
    });
  } catch (err: any) {
    console.error("[GET invite token] Error:", err);
    return NextResponse.json({ error: "Failed to load invitation." }, { status: 500 });
  }
}

/**
 * POST /api/invite/[token]
 * Accepts an invitation — creates membership for the current user.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "You must be signed in to accept this invitation." },
        { status: 401 }
      );
    }

    const { token } = await params;
    const userId = session.user.id;

    const invite = await prisma.organizationInvite.findUnique({
      where: { token },
      include: { organization: true },
    });

    if (!invite) {
      return NextResponse.json({ error: "Invitation not found." }, { status: 404 });
    }

    if (invite.expiresAt < new Date()) {
      return NextResponse.json({ error: "This invitation has expired." }, { status: 410 });
    }

    if (invite.acceptedAt) {
      return NextResponse.json({ error: "This invitation has already been used." }, { status: 410 });
    }

    // Verify the signed-in user's email matches the invite email
    const currentUser = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (currentUser?.email !== invite.email) {
      return NextResponse.json(
        {
          error: `This invitation was sent to ${invite.email}. Please sign in with that account.`,
        },
        { status: 403 }
      );
    }

    // Create membership + mark invite as accepted in a transaction
    await prisma.$transaction(async (tx) => {
      // Upsert membership (in case user already has one)
      await tx.membership.upsert({
        where: {
          userId_organizationId: {
            userId,
            organizationId: invite.organizationId,
          },
        },
        update: { role: invite.role },
        create: {
          userId,
          organizationId: invite.organizationId,
          role: invite.role,
        },
      });

      await tx.organizationInvite.update({
        where: { token },
        data: { acceptedAt: new Date() },
      });
    });

    return NextResponse.json({
      success: true,
      organizationId: invite.organizationId,
      orgSlug: invite.organization.slug,
    });
  } catch (err: any) {
    console.error("[POST invite accept] Error:", err);
    return NextResponse.json({ error: "Failed to accept invitation." }, { status: 500 });
  }
}
