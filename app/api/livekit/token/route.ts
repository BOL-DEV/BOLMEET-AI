import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { AccessToken } from "livekit-server-sdk";

export async function POST(req: NextRequest) {
  try {
    const { meetingId, participantName, guestName } = await req.json();

    if (!meetingId) {
      return NextResponse.json({ error: "meetingId is required" }, { status: 400 });
    }

    // 1. Fetch meeting & host metadata
    const meeting = await prisma.meeting.findUnique({
      where: { id: meetingId },
      include: {
        host: true,
      },
    });

    if (!meeting) {
      return NextResponse.json({ error: "Meeting not found" }, { status: 404 });
    }

    // 2. Resolve authentication session details
    const session = await auth();
    const userId = session?.user?.id ?? null;
    let isAuthorized = false;
    let finalIdentity = "";
    let finalName = "";

    if (userId) {
      // Authenticated User flow — session.user.id IS the db user id
      const dbUser = await prisma.user.findUnique({
        where: { id: userId },
      });

      if (dbUser) {
        // Host permission validation
        if (meeting.hostId === dbUser.id) {
          isAuthorized = true;
          finalIdentity = `user-${dbUser.id}`;
          finalName = dbUser.name || "Host User";
        } else if (meeting.organizationId) {
          // Organization Member permission validation
          const membership = await prisma.membership.findUnique({
            where: {
              userId_organizationId: {
                userId: dbUser.id,
                organizationId: meeting.organizationId,
              },
            },
          });
          if (membership) {
            isAuthorized = true;
            finalIdentity = `user-${dbUser.id}`;
            finalName = dbUser.name || "Member User";
          }
        } else {
          // General room access without org lock
          isAuthorized = true;
          finalIdentity = `user-${dbUser.id}`;
          finalName = dbUser.name || "Workspace User";
        }
      }
    } else {
      // Guest User flow
      const nameToUse = guestName || participantName;
      if (meeting.allowGuests && nameToUse && nameToUse.trim()) {
        isAuthorized = true;
        // Generate stable-like temporary id for guest
        finalIdentity = `guest-${Math.random().toString(36).substring(2, 9)}`;
        finalName = nameToUse.trim();
      }
    }

    if (!isAuthorized) {
      return NextResponse.json({ error: "Unauthorized access to meeting room" }, { status: 403 });
    }

    // 3. Build signed token
    const apiKey = process.env.LIVEKIT_API_KEY;
    const apiSecret = process.env.LIVEKIT_API_SECRET;
    const roomName = `room-${meeting.id}`;

    if (!apiKey || !apiSecret) {
      return NextResponse.json({ error: "LiveKit server keys are misconfigured" }, { status: 500 });
    }

    const at = new AccessToken(apiKey, apiSecret, {
      identity: finalIdentity,
      name: finalName,
    });

    at.addGrant({
      roomJoin: true,
      room: roomName,
      canPublish: true,
      canSubscribe: true,
      canPublishData: true,
    });

    const token = await at.toJwt();

    return NextResponse.json({
      token,
      room: roomName,
      identity: finalIdentity,
      name: finalName,
      serverUrl: process.env.LIVEKIT_URL,
    });
  } catch (err: any) {
    console.error("LiveKit token endpoint error: ", err);
    return NextResponse.json({ error: err.message || "Failed to issue token" }, { status: 500 });
  }
}
