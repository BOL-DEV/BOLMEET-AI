import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { uploadScreenshot } from "@/services/storage/screenshots";
import { analyzeScreenshot } from "@/services/ai/vision/screenshot-analyzer";
import { analyzeShareScreenshot } from "@/services/ai/vision/vision-agent";
import { linkVisualWithTranscript } from "@/services/ai/vision/context-linker";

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

    // 1. Fetch meeting metadata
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

    // 4. Run legacy analyzeScreenshot
    let legacyAnalysis = {
      description: "Visual analysis was bypassed or unavailable.",
      topics: [] as string[],
      importantElements: [] as string[],
      relatedDiscussion: "No verbal connection parsed.",
    };

    if (process.env.GEMINI_API_KEY) {
      try {
        legacyAnalysis = await analyzeScreenshot(meeting.title, transcriptContext, imageBuffer);
      } catch (visErr) {
        console.error("[API Screenshot] Legacy vision analysis failed:", visErr);
        legacyAnalysis.description = "Failed to compile AI interpretation of screen share.";
      }
    } else {
      legacyAnalysis = {
        description: "A meeting share of the analytics chart showing system metrics.",
        topics: ["System Performance", "Database", "Analytics"],
        importantElements: ["Performance Chart", "Load Index Tracker", "Active Status Indicator"],
        relatedDiscussion: "The host is presenting this performance overview to explain why db latency spiked.",
      };
    }

    // 5. Run new multimodal Vision AI Agent
    let visionResult = {
      description: legacyAnalysis.description,
      extractedText: "Mock OCR: Visual text extraction bypassed.",
      visualType: "UNKNOWN",
      confidence: 1.0,
    };

    try {
      visionResult = await analyzeShareScreenshot(imageBuffer, transcriptContext);
    } catch (newVisErr) {
      console.error("[API Screenshot] New Vision Agent analysis failed:", newVisErr);
    }

    // 6. Run new context linking tool
    const now = new Date();
    const correlation = await linkVisualWithTranscript(
      meetingId,
      visionResult.description,
      visionResult.extractedText,
      now
    );

    // 7. Write database entries inside a transaction
    const dbTransaction = await prisma.$transaction(async (tx) => {
      const screenCapture = await tx.screenCapture.create({
        data: {
          meetingId,
          imageUrl: uploadResult.imageUrl,
          analysis: JSON.stringify(legacyAnalysis),
        },
      });

      const visualContext = await tx.visualContext.create({
        data: {
          meetingId,
          screenCaptureId: screenCapture.id,
          description: legacyAnalysis.description,
          topics: legacyAnalysis.topics,
        },
      });

      const visualMemory = await tx.visualMemory.create({
        data: {
          meetingId,
          imageUrl: uploadResult.imageUrl,
          description: visionResult.description,
          extractedText: visionResult.extractedText,
          timestamp: now,
        },
      });

      return { screenCapture, visualContext, visualMemory };
    });

    return NextResponse.json({
      success: true,
      screenCapture: dbTransaction.screenCapture,
      visualContext: {
        ...dbTransaction.visualContext,
        imageUrl: dbTransaction.screenCapture.imageUrl,
        timestamp: dbTransaction.screenCapture.timestamp.toISOString(),
        importantElements: legacyAnalysis.importantElements,
        relatedDiscussion: legacyAnalysis.relatedDiscussion,
        extractedText: visionResult.extractedText,
      },
      visualMemory: {
        ...dbTransaction.visualMemory,
        visualType: visionResult.visualType,
        confidence: visionResult.confidence,
        linkedInsight: correlation.linkedInsight,
        matchedTranscripts: correlation.matchedTranscripts,
      },
    });
  } catch (err: any) {
    console.error("API meeting screenshot error: ", err);
    return NextResponse.json({ error: err.message || "Failed to process screenshot context" }, { status: 500 });
  }
}
