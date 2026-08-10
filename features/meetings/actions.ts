"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { ParticipantRole, MeetingStatus, MeetingEventType } from "@prisma/client";
import { generateAndSaveReport } from "@/services/ai/agents/report-agent";

// Alphanumeric code generator (e.g. 8XK29P)
async function generateUniqueMeetingCode(): Promise<string> {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // clear readable chars (no O/0, I/1)
  let code = "";
  let isUnique = false;

  while (!isUnique) {
    code = "";
    for (let i = 0; i < 6; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }

    const existing = await prisma.meeting.findUnique({
      where: { meetingCode: code },
    });

    if (!existing) {
      isUnique = true;
    }
  }

  return code;
}

/**
 * Gets the current session user's db record.
 * Returns null if not authenticated.
 */
async function getSessionUser() {
  try {
    const session = await auth();
    if (!session?.user?.id) return null;

    return await prisma.user.findUnique({
      where: { id: session.user.id },
    });
  } catch (error) {
    console.error("getSessionUser failed:", error);
    return null;
  }
}

/**
 * Creates a new meeting.
 */
export async function createMeetingAction(
  title: string,
  description?: string,
  allowGuests = true,
  organizationId?: string,
  isPrivate = false
) {
  const dbUser = await getSessionUser();
  if (!dbUser) {
    throw new Error("Unauthorized: Please sign in to create a meeting.");
  }

  const meetingCode = await generateUniqueMeetingCode();

  let resolvedOrgId = organizationId;
  if (!resolvedOrgId) {
    const firstOrg = await prisma.membership.findFirst({
      where: { userId: dbUser.id },
      select: { organizationId: true },
    });
    resolvedOrgId = firstOrg?.organizationId || undefined;
  }

  const meeting = await prisma.meeting.create({
    data: {
      title,
      description: description || null,
      meetingCode,
      allowGuests,
      isPrivate,
      hostId: dbUser.id,
      organizationId: resolvedOrgId || null,
      status: MeetingStatus.UPCOMING,
    },
  });

  revalidatePath("/dashboard");
  return meeting;
}

/**
 * Validates access and joins a user/guest to a meeting.
 */
export async function joinMeetingAction(meetingCode: string, guestName?: string) {
  const meeting = await prisma.meeting.findUnique({
    where: { meetingCode },
    include: {
      host: true,
      participants: {
        where: { leftAt: null },
      },
    },
  });

  if (!meeting) {
    return { success: false, error: "Meeting not found. Verify meeting code." };
  }

  if (meeting.status === MeetingStatus.COMPLETED) {
    return { success: false, error: "This meeting has already completed." };
  }

  const dbUser = await getSessionUser();

  // If the meeting is marked as private/executive, enforce strict authorization
  if (meeting.isPrivate) {
    if (!dbUser) {
      return { success: false, error: "Access Denied: Private meetings require authentication." };
    }

    const isHost = dbUser.id === meeting.hostId;
    let isAuthorized = isHost;

    if (!isAuthorized && meeting.organizationId) {
      const membership = await prisma.membership.findUnique({
        where: {
          userId_organizationId: {
            userId: dbUser.id,
            organizationId: meeting.organizationId,
          },
        },
      });
      // Expose private meetings only to organization ADMINs
      if (membership?.role === "ADMIN") {
        isAuthorized = true;
      }
    }

    if (!isAuthorized) {
      return { success: false, error: "Access Denied: You do not have permission to join this private executive meeting." };
    }
  }

  // Access check for guests
  if (!dbUser) {
    if (!meeting.allowGuests) {
      return { success: false, error: "Access Denied: This meeting does not allow guest participants." };
    }
    if (!guestName || !guestName.trim()) {
      return { success: false, error: "Name required: Guest users must input a display name." };
    }

    // Create Guest Participant row
    const participant = await prisma.participant.create({
      data: {
        meetingId: meeting.id,
        guestName: guestName.trim(),
        role: ParticipantRole.GUEST,
      },
    });

    // Write Timeline Event
    await prisma.meetingEvent.create({
      data: {
        meetingId: meeting.id,
        type: MeetingEventType.PARTICIPANT_JOINED,
        metadata: { details: `Guest ${guestName.trim()} joined the room.` },
      },
    });

    return { success: true, meeting, participant };
  }

  // Authenticated Member joins
  const role = dbUser.id === meeting.hostId ? ParticipantRole.HOST : ParticipantRole.MEMBER;

  // Verify if they are already inside
  let participant = meeting.participants.find((p) => p.userId === dbUser.id);

  if (!participant) {
    participant = await prisma.participant.create({
      data: {
        meetingId: meeting.id,
        userId: dbUser.id,
        guestName: dbUser.name || "Member",
        role,
      },
    });

    // Write Timeline Event
    await prisma.meetingEvent.create({
      data: {
        meetingId: meeting.id,
        type: MeetingEventType.PARTICIPANT_JOINED,
        metadata: { details: `${dbUser.name || "Member"} (${role}) joined the room.` },
      },
    });
  }

  return { success: true, meeting, participant };
}

/**
 * Starts a meeting (Host only)
 */
export async function startMeetingAction(meetingId: string) {
  const dbUser = await getSessionUser();
  if (!dbUser) {
    throw new Error("Unauthorized: Please sign in to start a meeting.");
  }

  const meeting = await prisma.meeting.findUnique({
    where: { id: meetingId },
  });

  if (!meeting) {
    throw new Error("Meeting not found.");
  }

  if (meeting.hostId !== dbUser.id) {
    throw new Error("Forbidden: Only the host can start this meeting.");
  }

  if (meeting.status !== MeetingStatus.UPCOMING) {
    return meeting; // Already active/completed
  }

  const updatedMeeting = await prisma.meeting.update({
    where: { id: meetingId },
    data: {
      status: MeetingStatus.ACTIVE,
      startedAt: new Date(),
    },
  });

  await prisma.meetingEvent.create({
    data: {
      meetingId,
      type: MeetingEventType.MEETING_STARTED,
      metadata: { details: "Meeting room started by Host." },
    },
  });

  revalidatePath(`/meeting/${meeting.meetingCode}`);
  return updatedMeeting;
}

/**
 * Leaves a meeting session, ending the meeting if host leaves
 */
export async function leaveMeetingAction(participantId: string, endForEveryone = true) {
  const participant = await prisma.participant.findUnique({
    where: { id: participantId },
    include: { meeting: true },
  });

  if (!participant) {
    return { success: false, error: "Participant session not found." };
  }

  if (participant.leftAt) {
    return { success: true }; // already left
  }

  // Update participant left time
  await prisma.participant.update({
    where: { id: participantId },
    data: { leftAt: new Date() },
  });

  // Write Event
  const participantName = participant.guestName || "Member";
  await prisma.meetingEvent.create({
    data: {
      meetingId: participant.meetingId,
      type: MeetingEventType.PARTICIPANT_LEFT,
      metadata: { details: `${participantName} left the room.` },
    },
  });

  // Host leaves -> Complete meeting if requested
  if (participant.role === ParticipantRole.HOST) {
    if (endForEveryone) {
      await prisma.meeting.update({
        where: { id: participant.meetingId },
        data: {
          status: MeetingStatus.COMPLETED,
          endedAt: new Date(),
        },
      });

      await prisma.meetingEvent.create({
        data: {
          meetingId: participant.meetingId,
          type: MeetingEventType.MEETING_ENDED,
          metadata: { details: "Meeting room ended because the Host ended the session." },
        },
      });

      // Trigger report generation in background without blocking host exit
      generateAndSaveReport(participant.meetingId).catch((err) => {
        console.error(`[Background Report Generation] Failed for meeting ${participant.meetingId}:`, err);
      });
    } else {
      await prisma.meetingEvent.create({
        data: {
          meetingId: participant.meetingId,
          type: MeetingEventType.PARTICIPANT_LEFT,
          metadata: { details: "Host left the session, but meeting remains active." },
        },
      });
    }
  }

  // Count active participants remaining in this room
  const activeCount = await prisma.participant.count({
    where: {
      meetingId: participant.meetingId,
      leftAt: null,
    },
  });

  if (activeCount === 0) {
    // Schedule a 30-minute idle termination check
    setTimeout(async () => {
      try {
        const currentActiveCount = await prisma.participant.count({
          where: {
            meetingId: participant.meetingId,
            leftAt: null,
          },
        });

        if (currentActiveCount === 0) {
          const currentMeeting = await prisma.meeting.findUnique({
            where: { id: participant.meetingId },
          });

          if (currentMeeting && currentMeeting.status === MeetingStatus.ACTIVE) {
            await prisma.meeting.update({
              where: { id: participant.meetingId },
              data: {
                status: MeetingStatus.COMPLETED,
                endedAt: new Date(),
              },
            });

            await prisma.meetingEvent.create({
              data: {
                meetingId: participant.meetingId,
                type: MeetingEventType.MEETING_ENDED,
                metadata: { details: "Meeting auto-terminated due to 30 minutes of inactivity." },
              },
            });

            // Trigger report generation in background
            generateAndSaveReport(participant.meetingId).catch((err) => {
              console.error(`[Background Report Generation] Failed for meeting ${participant.meetingId}:`, err);
            });
          }
        }
      } catch (err) {
        console.error("[Inactivity Auto-Termination] Failed to run check:", err);
      }
    }, 30 * 60 * 1000); // 30 minutes
  }

  revalidatePath("/dashboard");
  return { success: true };
}

/**
 * Records a real-time meeting event from client side.
 */
export async function recordMeetingEventAction(
  meetingId: string,
  type: MeetingEventType,
  metadata?: any
) {
  return await prisma.meetingEvent.create({
    data: {
      meetingId,
      type,
      metadata: metadata || null,
    },
  });
}

/**
 * Automatically terminates meetings that have had 0 active participants for more than 30 minutes.
 */
export async function cleanupEmptyMeetings() {
  const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000);
  
  try {
    const activeMeetings = await prisma.meeting.findMany({
      where: {
        status: MeetingStatus.ACTIVE,
      },
      include: {
        participants: {
          orderBy: { leftAt: "desc" },
        },
      },
    });

    for (const meeting of activeMeetings) {
      const activeParticipants = meeting.participants.filter(p => p.leftAt === null);
      if (activeParticipants.length === 0) {
        const lastLeft = meeting.participants[0]?.leftAt;
        if (
          (lastLeft && new Date(lastLeft) < thirtyMinutesAgo) ||
          (!lastLeft && meeting.createdAt < thirtyMinutesAgo)
        ) {
          console.log(`[Auto-Termination] Terminating empty meeting ${meeting.id} due to 30 mins inactivity.`);
          await prisma.meeting.update({
            where: { id: meeting.id },
            data: {
              status: MeetingStatus.COMPLETED,
              endedAt: new Date(),
            },
          });

          await prisma.meetingEvent.create({
            data: {
              meetingId: meeting.id,
              type: MeetingEventType.MEETING_ENDED,
              metadata: { details: "Meeting auto-terminated due to 30 minutes of inactivity." },
            },
          });

          generateAndSaveReport(meeting.id).catch((err) => {
            console.error(`[Background Report Generation] Failed for meeting ${meeting.id}:`, err);
          });
        }
      }
    }
  } catch (err) {
    console.error("[Cleanup Empty Meetings] Failed:", err);
  }
}
