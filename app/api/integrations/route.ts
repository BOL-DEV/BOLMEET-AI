import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";

/**
 * Helper to get or create a default fallback organization.
 * Ensures the integrations feature works in clean environments.
 */
async function resolveOrganizationId(orgIdParam: string | null, userId: string): Promise<string> {
  if (orgIdParam && orgIdParam !== "null" && orgIdParam !== "undefined") {
    // Verify membership
    const membership = await prisma.membership.findFirst({
      where: { userId, organizationId: orgIdParam },
    });
    if (membership) return orgIdParam;
  }

  // Fallback: Check if user belongs to any organization
  const defaultOrg = await prisma.membership.findFirst({
    where: { userId },
    select: { organizationId: true },
  });

  if (defaultOrg) {
    return defaultOrg.organizationId;
  }

  // Create a default organization for this user
  const org = await prisma.$transaction(async (tx) => {
    const newOrg = await tx.organization.create({
      data: {
        name: "My Team Workspace",
        slug: `workspace-${userId.substring(0, 8)}`,
        ownerId: userId,
      },
    });

    await tx.membership.create({
      data: {
        userId,
        organizationId: newOrg.id,
        role: "ADMIN",
      },
    });

    return newOrg;
  });

  return org.id;
}

/**
 * Helper to verify user is ADMIN of organization.
 */
async function verifyAdminRole(userId: string, organizationId: string): Promise<boolean> {
  const membership = await prisma.membership.findUnique({
    where: { userId_organizationId: { userId, organizationId } },
  });
  return membership?.role === "ADMIN";
}

/**
 * GET /api/integrations?organizationId=[id]
 * Retrieves integration status (e.g. Slack configuration) for an organization.
 */
export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const orgIdParam = searchParams.get("organizationId");
    const organizationId = await resolveOrganizationId(orgIdParam, session.user.id);

    const integration = await prisma.integration.findFirst({
      where: { 
        organizationId,
        type: "SLACK",
      },
    });

    return NextResponse.json({
      status: "success",
      organizationId,
      integration: integration ? {
        id: integration.id,
        organizationId: integration.organizationId,
        type: integration.type,
        status: integration.status,
        configuration: integration.configuration,
        createdAt: integration.createdAt,
      } : null,
    });
  } catch (err: any) {
    console.error("[API Integrations GET] Failed to fetch integration status:", err);
    return NextResponse.json(
      { error: err.message || "Failed to retrieve integration status" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/integrations
 * Connects or updates Slack integration workspace settings.
 */
export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { organizationId: orgIdParam, defaultChannel, webhookUrl } = body;

    const organizationId = await resolveOrganizationId(orgIdParam, session.user.id);

    // Hardened check: Admin only for integrations setup
    const isAdmin = await verifyAdminRole(session.user.id, organizationId);
    if (!isAdmin) {
      return NextResponse.json({ error: "Forbidden: Admin access required" }, { status: 403 });
    }

    const channel = defaultChannel || "#general";
    const config = {
      channel,
      webhookUrl: webhookUrl || null,
    };

    // Find if integration exists
    const existing = await prisma.integration.findFirst({
      where: {
        organizationId,
        type: "SLACK",
      },
    });

    let integration;

    if (existing) {
      integration = await prisma.integration.update({
        where: { id: existing.id },
        data: {
          status: "CONNECTED",
          configuration: config,
        },
      });
    } else {
      integration = await prisma.integration.create({
        data: {
          organizationId,
          type: "SLACK",
          status: "CONNECTED",
          configuration: config,
        },
      });
    }

    console.log(`[API Integrations POST] Slack workspace connected successfully to channel: ${channel}`);

    return NextResponse.json({
      status: "success",
      integration,
    });
  } catch (err: any) {
    console.error("[API Integrations POST] Failed to connect workspace:", err);
    return NextResponse.json(
      { error: err.message || "Failed to connect integration" },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/integrations
 * Disconnects the integration.
 */
export async function DELETE(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const orgIdParam = searchParams.get("organizationId");
    const organizationId = await resolveOrganizationId(orgIdParam, session.user.id);

    // Hardened check: Admin only to disconnect integrations
    const isAdmin = await verifyAdminRole(session.user.id, organizationId);
    if (!isAdmin) {
      return NextResponse.json({ error: "Forbidden: Admin access required" }, { status: 403 });
    }

    await prisma.integration.deleteMany({
      where: {
        organizationId,
        type: "SLACK",
      },
    });

    console.log(`[API Integrations DELETE] Slack workspace disconnected successfully`);

    return NextResponse.json({
      status: "success",
      message: "Workspace disconnected successfully",
    });
  } catch (err: any) {
    console.error("[API Integrations DELETE] Failed to disconnect workspace:", err);
    return NextResponse.json(
      { error: err.message || "Failed to disconnect integration" },
      { status: 500 }
    );
  }
}
