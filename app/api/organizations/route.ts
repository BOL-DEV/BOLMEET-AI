import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { MeetingStatus, ParticipantRole } from "@prisma/client";

const createOrgSchema = z.object({
  name: z.string().min(2, "Organization name must be at least 2 characters"),
  slug: z
    .string()
    .min(2)
    .regex(/^[a-z0-9-]+$/, "Slug must be lowercase letters, numbers, and hyphens only"),
});

/**
 * GET /api/organizations
 * Returns the user's organizations.
 */
export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const memberships = await prisma.membership.findMany({
      where: { userId: session.user.id },
      include: {
        organization: {
          include: {
            _count: { select: { memberships: true, meetings: true } },
          },
        },
      },
      orderBy: { organization: { createdAt: "asc" } },
    });

    return NextResponse.json({
      organizations: memberships.map((m) => ({
        ...m.organization,
        role: m.role,
      })),
    });
  } catch (err: any) {
    console.error("[GET /api/organizations] Error:", err);
    return NextResponse.json({ error: "Failed to load organizations." }, { status: 500 });
  }
}

/**
 * POST /api/organizations
 * Creates a new organization and sets user as ADMIN.
 * Optionally populates workspace with demo meeting intelligence data.
 */
export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;
    const body = await req.json();
    const parsed = createOrgSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0].message },
        { status: 400 }
      );
    }

    const { name, slug } = parsed.data;
    const populateDemo = !!body.populateDemo;

    // Check slug uniqueness
    const existing = await prisma.organization.findUnique({ where: { slug } });
    if (existing) {
      return NextResponse.json(
        { error: "This workspace URL is already taken. Please choose another." },
        { status: 409 }
      );
    }

    // Create core organization and membership inside transaction (must be lightweight to avoid timeout)
    const org = await prisma.$transaction(async (tx) => {
      const organization = await tx.organization.create({
        data: {
          name,
          slug,
          ownerId: userId,
        },
      });

      await tx.membership.create({
        data: {
          userId,
          organizationId: organization.id,
          role: "ADMIN",
        },
      });

      return organization;
    }, {
      timeout: 10000, // 10s timeout
    });

    // Migrate any legacy meetings created by the user before they had a workspace
    try {
      const migrated = await prisma.meeting.updateMany({
        where: {
          hostId: userId,
          organizationId: null,
        },
        data: {
          organizationId: org.id,
        },
      });
      console.log(`[Onboarding] Successfully migrated ${migrated.count} legacy meetings to organization: ${org.id}`);
    } catch (migErr) {
      console.error("[Onboarding] Non-fatal error migrating legacy meetings:", migErr);
    }

    // Populate demo data (done outside the main transaction to avoid timing out Supabase pooler connections)
    if (populateDemo) {
      try {
        const demoMeeting = await prisma.meeting.create({
          data: {
            organizationId: org.id,
            hostId: userId,
            title: "Q3 Launch Strategy Sync (Demo)",
            description: "Reviewing marketing launch checklists, pricing updates, and LiveKit streaming optimization.",
            meetingCode: `DEMO-${Math.floor(100 + Math.random() * 900)}`,
            status: MeetingStatus.COMPLETED,
            allowGuests: true,
            startedAt: new Date(Date.now() - 2 * 60 * 60 * 1000), // 2 hours ago
            endedAt: new Date(Date.now() - 1 * 60 * 60 * 1000),   // 1 hour ago
          },
        });

        // Add Host as participant
        await prisma.participant.create({
          data: {
            meetingId: demoMeeting.id,
            userId,
            guestName: session.user?.name || "Workspace Creator",
            role: ParticipantRole.HOST,
            joinedAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
            leftAt: new Date(Date.now() - 1 * 60 * 60 * 1000),
          },
        });

        // Add simulated participant
        await prisma.participant.create({
          data: {
            meetingId: demoMeeting.id,
            guestName: "Sarah Jenkins",
            role: ParticipantRole.MEMBER,
            joinedAt: new Date(Date.now() - 110 * 60 * 1000),
            leftAt: new Date(Date.now() - 65 * 60 * 1000),
          },
        });

        // Mock Transcripts
        const transcripts = [
          { speakerName: "Sarah Jenkins", content: "Let's review the onboarding pages and launch design. I integrated responsive columns and micro-animations.", startTime: 0, endTime: 15 },
          { speakerName: "Sarah Jenkins", content: "We also need to implement flat SaaS pricing tiers to replace per-minute credits.", startTime: 16, endTime: 30 },
          { speakerName: "System (AI Teammate)", content: "Detected potential decision: transition client billing to flat monthly workspace tiers.", startTime: 31, endTime: 40 },
          { speakerName: "Bruce Banner", content: "I'll make sure the React Query staleTime is configured for 5 minutes to keep page switching performant.", startTime: 41, endTime: 58 },
        ];

        for (const t of transcripts) {
          await prisma.transcript.create({
            data: {
              meetingId: demoMeeting.id,
              speakerName: t.speakerName,
              content: t.content,
              startTime: t.startTime,
              endTime: t.endTime,
              confidence: 0.97,
            },
          });
        }

        // Mock Decisions
        await prisma.decision.create({
          data: {
            meetingId: demoMeeting.id,
            content: "Approved the new green glassmorphic design theme for BOLMEET V1.",
            context: "Discussing layout transitions, CSS animations, and workspace aesthetics.",
            madeBy: { name: session.user?.name || "Admin" },
            timestamp: "00:15",
            confidence: 0.99,
          },
        });

        await prisma.decision.create({
          data: {
            meetingId: demoMeeting.id,
            content: "Transition client billing model from per-minute credits to flat SaaS workspace tier subscriptions.",
            context: "Reviewing pricing restructure and business optimization goals.",
            madeBy: { name: "Sarah Jenkins" },
            timestamp: "00:28",
            confidence: 0.94,
          },
        });

        // Mock Tasks
        await prisma.task.create({
          data: {
            meetingId: demoMeeting.id,
            title: "Configure React Query caching staleTime to 5 minutes",
            description: "Set query options on provider wrapper to prevent dashboard tab toggles from hammering database connections.",
            assignedTo: "Bruce Banner",
            deadline: "Next Monday",
            status: "TODO",
            confidence: 0.98,
          },
        });

        await prisma.task.create({
          data: {
            meetingId: demoMeeting.id,
            title: "Draft documentation for Slack integrations Webhook configs",
            description: "Outline setup steps for org webhooks to post transcripts to designated channels.",
            assignedTo: "Sarah Jenkins",
            deadline: "Tomorrow",
            status: "DONE",
            confidence: 0.96,
          },
        });

        // Mock AI Report
        await prisma.meetingReport.create({
          data: {
            meetingId: demoMeeting.id,
            summary: "The team validated layout adjustments and approved the flat monthly subscription SaaS pricing restructure. Bruce will optimize client side React Query config while Sarah documents the Slack notification webhooks.",
            topics: ["Q3 Launch Setup", "Pricing Tier Changes", "Performance Tune-up"],
            keyPoints: [
              "Sarah Jenkins finalized onboarding animations.",
              "Bruce Banner is configuring API query deduplication.",
              "Flat-tier monthly subscriptions officially adopted.",
            ],
            visualInsights: [
              "Video meeting views successfully wrapped in dynamic lazy loaders.",
              "Bell alert panel dropdown integrated for AI jobs updates.",
            ],
          },
        });

        // Welcome Notification
        await prisma.notification.create({
          data: {
            userId,
            title: "Demo Data Generated",
            message: `Successfully populated your workspace "${name}" with simulated Q3 strategy meetings, AI reports, action items, and follow-ups.`,
            type: "SUCCESS",
          },
        });
      } catch (demoError: any) {
        // Log errors, but do not fail the overall workspace creation
        console.error("[POST /api/organizations] Failed to populate demo data (non-fatal):", demoError);
      }
    }

    return NextResponse.json({ success: true, organization: org }, { status: 201 });
  } catch (err: any) {
    console.error("[POST /api/organizations] Error:", err);
    return NextResponse.json({ error: err.message || "Failed to create organization." }, { status: 500 });
  }
}
