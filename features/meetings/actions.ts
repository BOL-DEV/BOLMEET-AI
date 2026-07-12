"use server";

import { revalidatePath } from "next/cache";
import { auth, currentUser } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { ParticipantRole, MeetingStatus, MeetingEventType } from "@prisma/client";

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

// Syncs Clerk user session to Prisma database User record
async function getOrCreateDbUser() {
  try {
    const user = await currentUser();
    if (!user) return null;
    const email = user.emailAddresses[0]?.emailAddress || "";
    const name = `${user.firstName || ""} ${user.lastName || ""}`.trim() || "Workspace User";
    const avatar = user.imageUrl || "";

    return await prisma.user.upsert({
      where: { clerkId: user.id },
      update: { name, email, avatar },
      create: {
        clerkId: user.id,
        email,
        name,
        avatar,
      },
    });
  } catch (error) {
    console.error("Clerk currentUser retrieval failed:", error);
    return null;
  }
}

/**
 * Creates a new meeting.
 */
export async function createMeetingAction(
  title: string,
  description?: string,
  allowGuests = true
) {
  const dbUser = await getOrCreateDbUser();
  if (!dbUser) {
    throw new Error("Unauthorized: Please sign in to create a meeting.");
  }

  const meetingCode = await generateUniqueMeetingCode();

  const meeting = await prisma.meeting.create({
    data: {
      title,
      description: description || null,
      meetingCode,
      allowGuests,
      hostId: dbUser.id,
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

  const dbUser = await getOrCreateDbUser();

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
  const dbUser = await getOrCreateDbUser();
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
export async function leaveMeetingAction(participantId: string) {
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

  // Host leaves -> Complete meeting
  if (participant.role === ParticipantRole.HOST) {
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
        metadata: { details: "Meeting room ended because the Host left the session." },
      },
    });
  }

  revalidatePath("/dashboard");
  return { success: true };
}

/**
 * Records a real-time meeting event from client side (e.g. SCREEN_STARTED, SCREEN_STOPPED, PARTICIPANT_JOINED, PARTICIPANT_LEFT).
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
