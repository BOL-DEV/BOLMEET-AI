import { prisma } from "@/lib/prisma";

export interface MeetingReportContext {
  meetingId: string;
  title: string;
  description?: string | null;
  participants: Array<{ name: string; role: string }>;
  transcripts: Array<{ speakerName: string; content: string; startTime: number }>;
  visualContexts: Array<{ description: string; topics: string[] }>;
}

/**
 * Queries Prisma database to fetch and package all necessary meeting context 
 * (transcripts, visual context, participants) into a clean format for AI summarization.
 */
export async function buildMeetingReportContext(meetingId: string): Promise<MeetingReportContext> {
  const meeting = await prisma.meeting.findUnique({
    where: { id: meetingId },
    include: {
      participants: {
        select: {
          guestName: true,
          role: true,
          user: {
            select: {
              name: true,
            },
          },
        },
      },
      transcripts: {
        orderBy: {
          startTime: "asc",
        },
        select: {
          speakerName: true,
          content: true,
          startTime: true,
        },
      },
      visualContexts: {
        select: {
          description: true,
          topics: true,
        },
      },
    },
  });

  if (!meeting) {
    throw new Error(`Meeting not found for report context building: ${meetingId}`);
  }

  const participants = meeting.participants.map((p) => {
    const name = p.user?.name || p.guestName || "Participant";
    return { name, role: p.role };
  });

  // Safe mapping of visual contexts and their JSON-based topics field
  const visualContexts = meeting.visualContexts.map((vc) => {
    let parsedTopics: string[] = [];
    if (vc.topics) {
      if (Array.isArray(vc.topics)) {
        parsedTopics = vc.topics as string[];
      } else if (typeof vc.topics === "string") {
        try {
          parsedTopics = JSON.parse(vc.topics);
        } catch (_) {}
      }
    }
    return {
      description: vc.description,
      topics: parsedTopics,
    };
  });

  return {
    meetingId,
    title: meeting.title,
    description: meeting.description,
    participants,
    transcripts: meeting.transcripts,
    visualContexts,
  };
}
