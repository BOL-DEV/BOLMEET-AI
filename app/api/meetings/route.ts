import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";

import { cleanupEmptyMeetings } from "@/features/meetings/actions";

/**
 * Endpoint for fetching meeting logs or listing meetings with organization scoping and pagination.
 * GET /api/meetings?id=[meetingId]
 * GET /api/meetings?code=[meetingCode]
 * GET /api/meetings?organizationId=[orgId]&limit=[10]&page=[1]
 */
export async function GET(req: NextRequest) {
  try {
    // Clean up empty inactive meetings in the background
    cleanupEmptyMeetings().catch((err) => console.error("[API Meetings] Inactivity cleanup failed:", err));

    const session = await auth();
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    const code = searchParams.get("code");

    // 1. Single meeting detail retrieval (validated if private)
    if (id) {
      const meeting = await prisma.meeting.findUnique({
        where: { id },
        include: { host: { select: { id: true, name: true, email: true, image: true } } },
      });

      if (!meeting) {
        return NextResponse.json({ error: "Meeting not found" }, { status: 404 });
      }

      if (meeting.isPrivate) {
        if (!session?.user?.id) {
          return NextResponse.json({ error: "Unauthorized: Private meeting" }, { status: 401 });
        }
        const isHost = meeting.hostId === session.user.id;
        let isAuthorized = isHost;
        if (!isAuthorized && meeting.organizationId) {
          const membership = await prisma.membership.findUnique({
            where: {
              userId_organizationId: { userId: session.user.id, organizationId: meeting.organizationId },
            },
          });
          if (membership?.role === "ADMIN") {
            isAuthorized = true;
          }
        }
        if (!isAuthorized) {
          return NextResponse.json({ error: "Forbidden: Access to private meeting details is denied" }, { status: 403 });
        }
      }

      return NextResponse.json(meeting);
    }

    if (code) {
      const meeting = await prisma.meeting.findUnique({
        where: { meetingCode: code },
        include: { host: { select: { id: true, name: true, email: true, image: true } } },
      });

      if (!meeting) {
        return NextResponse.json({ error: "Meeting not found" }, { status: 404 });
      }

      if (meeting.isPrivate) {
        if (!session?.user?.id) {
          return NextResponse.json({ error: "Unauthorized: Private meeting" }, { status: 401 });
        }
        const isHost = meeting.hostId === session.user.id;
        let isAuthorized = isHost;
        if (!isAuthorized && meeting.organizationId) {
          const membership = await prisma.membership.findUnique({
            where: {
              userId_organizationId: { userId: session.user.id, organizationId: meeting.organizationId },
            },
          });
          if (membership?.role === "ADMIN") {
            isAuthorized = true;
          }
        }
        if (!isAuthorized) {
          return NextResponse.json({ error: "Forbidden: Access to private meeting details is denied" }, { status: 403 });
        }
      }

      return NextResponse.json(meeting);
    }

    // 2. Paginated listing of meetings for a workspace (Requires session validation)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;
    const orgIdParam = searchParams.get("organizationId");
    
    // Resolve organization
    let organizationId = orgIdParam;
    if (!organizationId || organizationId === "null" || organizationId === "undefined") {
      const defaultOrg = await prisma.membership.findFirst({
        where: { userId },
        select: { organizationId: true },
      });
      organizationId = defaultOrg?.organizationId || null;
    }

    if (!organizationId) {
      return NextResponse.json({ meetings: [], totalCount: 0, totalPages: 0, page: 1 });
    }

    // Verify user membership in this organization
    const membership = await prisma.membership.findUnique({
      where: {
        userId_organizationId: { userId, organizationId },
      },
    });

    if (!membership) {
      return NextResponse.json({ error: "Forbidden: Not a member of this workspace" }, { status: 403 });
    }

    // Parse pagination variables
    const limit = Math.max(1, Math.min(100, Number(searchParams.get("limit") || "10")));
    const page = Math.max(1, Number(searchParams.get("page") || "1"));
    const skip = (page - 1) * limit;

    // Filter private meetings unless the user is host, admin, or participant
    const meetingsQueryWhere: any = {
      organizationId,
    };

    if (membership.role !== "ADMIN") {
      meetingsQueryWhere.OR = [
        { isPrivate: false },
        { hostId: userId },
        {
          participants: {
            some: {
              userId,
            },
          },
        },
      ];
    }

    const [meetings, totalCount] = await Promise.all([
      prisma.meeting.findMany({
        where: meetingsQueryWhere,
        include: { host: { select: { id: true, name: true, email: true, image: true } } },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.meeting.count({
        where: meetingsQueryWhere,
      }),
    ]);

    const totalPages = Math.ceil(totalCount / limit);

    return NextResponse.json({
      meetings,
      totalCount,
      totalPages,
      page,
      limit,
    });
  } catch (err: any) {
    console.error("[GET /api/meetings] Failed to load meetings list:", err);
    return NextResponse.json({ error: "Database query error" }, { status: 500 });
  }
}
