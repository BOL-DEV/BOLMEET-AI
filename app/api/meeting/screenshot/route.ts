import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { uploadScreenshot } from "@/services/storage/screenshots";
import { analyzeScreenshot } from "@/services/ai/vision/screenshot-analyzer";

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const meetingId = formData.get("meetingId") as string;
    const transcriptContext = (formData.get("transcripts") as string) || "";
    const file = formData.get("file") as File;

    if (!meetingId) {
      return NextResponse.json({ error: "meetingId is required" }, { status: 400 });
    }

    if (!file) {
      return NextResponse.json({ error: "file screenshot is required" }, { status: 400 });
    }

    // 1. Fetch meeting title metadata
    const meeting = await prisma.meeting.findUnique({
      where: { id: meetingId },
    });

    if (!meeting) {
      return NextResponse.json({ error: "Meeting not found" }, { status: 404 });
    }

    // 2. Read file to buffer
    const arrayBuffer = await file.arrayBuffer();
    const imageBuffer = Buffer.from(arrayBuffer);

    // 3. Upload to Supabase Storage screenshots bucket
    const fileName = `frame-${Date.now()}.jpg`;
    const uploadResult = await uploadScreenshot(meetingId, fileName, imageBuffer);

    // 4. Perform Vision analysis
    let analysisResult = {
      description: "Visual analysis was bypassed or unavailable.",
      topics: [] as string[],
      importantElements: [] as string[],
      relatedDiscussion: "No verbal connection parsed.",
    };

    // If Gemini key is configured, perform analysis, else bypass for mock testing
    if (process.env.GEMINI_API_KEY) {
      try {
        analysisResult = await analyzeScreenshot(meeting.title, transcriptContext, imageBuffer);
      } catch (visErr) {
        console.error("[API Screenshot] Vision analysis failed:", visErr);
        // Fallback placeholder values to avoid failing upload chain
        analysisResult.description = "Failed to compile AI interpretation of screen share.";
      }
    } else {
      // Mock analysis for offline simulation mode
      analysisResult = {
        description: "A meeting share of the analytics chart showing system metrics.",
        topics: ["System Performance", "Database", "Analytics"],
        importantElements: ["Performance Chart", "Load Index Tracker", "Active Status Indicator"],
        relatedDiscussion: "The host is presenting this performance overview to explain why db latency spiked.",
      };
    }

    // 5. Write database context entries in a transaction
    const dbTransaction = await prisma.$transaction(async (tx) => {
      const screenCapture = await tx.screenCapture.create({
        data: {
          meetingId,
          imageUrl: uploadResult.imageUrl,
          analysis: JSON.stringify(analysisResult),
        },
      });

      const visualContext = await tx.visualContext.create({
        data: {
          meetingId,
          screenCaptureId: screenCapture.id,
          description: analysisResult.description,
          topics: analysisResult.topics,
        },
      });

      return { screenCapture, visualContext };
    });

    return NextResponse.json({
      success: true,
      screenCapture: dbTransaction.screenCapture,
      visualContext: {
        ...dbTransaction.visualContext,
        imageUrl: dbTransaction.screenCapture.imageUrl,
        timestamp: dbTransaction.screenCapture.timestamp.toISOString(),
        importantElements: analysisResult.importantElements,
        relatedDiscussion: analysisResult.relatedDiscussion,
      },
    });
  } catch (err: any) {
    console.error("API meeting screenshot error: ", err);
    return NextResponse.json({ error: err.message || "Failed to process screenshot context" }, { status: 500 });
  }
}
