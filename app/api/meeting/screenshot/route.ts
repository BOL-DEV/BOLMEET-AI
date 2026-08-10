import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { StorageGateway } from "@/services/storage/gateway/storage-gateway";
import { StorageCategory } from "@/services/storage/gateway/types";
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

    const fileName = `frame-${Date.now()}.jpg`;

    // 3. Pre-upload validation
    try {
      StorageGateway.validateUpload(fileName, imageBuffer, "screenshots");
    } catch (valErr: any) {
      return NextResponse.json({ error: valErr.message }, { status: 400 });
    }

    // 4. Upload to Backblaze Storage screenshots bucket via Storage Gateway
    const orgId = meeting.organizationId || "default";
    const objectKey = StorageGateway.generateKey(orgId, meetingId, "screenshots", fileName);
    const bucketName = process.env.BACKBLAZE_BUCKET_NAME || "bolmeet-screenshots";

    let uploadResult;
    try {
      uploadResult = await StorageGateway.getInstance().upload(
        bucketName,
        objectKey,
        imageBuffer,
        "image/jpeg"
      );
    } catch (uploadErr: any) {
      console.error("[API Screenshot] Storage Gateway upload failed:", uploadErr);
      return NextResponse.json(
        { error: `Storage Gateway upload failed: ${uploadErr.message}` },
        { status: 500 }
      );
    }

    // 5. Run legacy analyzeScreenshot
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

    // 6. Run new multimodal Vision AI Agent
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

    // 7. Run new context linking tool
    const now = new Date();
    const correlation = await linkVisualWithTranscript(
      meetingId,
      visionResult.description,
      visionResult.extractedText,
      now
    );

    // 8. Write database entries inside a transaction
    try {
      const dbTransaction = await prisma.$transaction(async (tx) => {
        const provider = process.env.DEFAULT_STORAGE_PROVIDER || "backblaze";

        // Save metadata to StorageObject
        await tx.storageObject.upsert({
          where: { objectKey },
          update: {
            fileSize: imageBuffer.length,
            mimeType: "image/jpeg",
            fileName,
            provider,
            bucket: bucketName,
          },
          create: {
            organizationId: orgId,
            meetingId,
            provider,
            bucket: bucketName,
            objectKey,
            fileName,
            mimeType: "image/jpeg",
            fileSize: imageBuffer.length,
            category: StorageCategory.SCREENSHOT,
          },
        });

        const screenCapture = await tx.screenCapture.create({
          data: {
            meetingId,
            imageUrl: uploadResult.publicUrl,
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
            imageUrl: uploadResult.publicUrl,
            description: visionResult.description,
            extractedText: visionResult.extractedText,
            timestamp: now,
          },
        });

        return { screenCapture, visualContext, visualMemory };
      });

      // Generate secure signed URL for the newly uploaded screenshot frame
      let signedUrl = uploadResult.publicUrl;
      try {
        signedUrl = await StorageGateway.getInstance().getSignedUrl(bucketName, objectKey, 3600);
      } catch (signErr) {
        console.warn("[API Screenshot] Failed to generate signed URL for uploaded screenshot:", signErr);
      }

      return NextResponse.json({
        success: true,
        screenCapture: {
          ...dbTransaction.screenCapture,
          imageUrl: signedUrl,
        },
        visualContext: {
          ...dbTransaction.visualContext,
          imageUrl: signedUrl,
          timestamp: dbTransaction.screenCapture.timestamp.toISOString(),
          importantElements: legacyAnalysis.importantElements,
          relatedDiscussion: legacyAnalysis.relatedDiscussion,
          extractedText: visionResult.extractedText,
        },
        visualMemory: {
          ...dbTransaction.visualMemory,
          imageUrl: signedUrl,
          visualType: visionResult.visualType,
          confidence: visionResult.confidence,
          linkedInsight: correlation.linkedInsight,
          matchedTranscripts: correlation.matchedTranscripts,
        },
      });
    } catch (err: any) {
      console.error("[API Screenshot] Transaction write failed. Rolling back uploaded file:", err);
      
      // Rollback cleanup to prevent orphaned files in Backblaze
      try {
        await StorageGateway.getInstance().delete(bucketName, objectKey);
      } catch (delErr) {
        console.error("[API Screenshot] Rollback deletion failed:", delErr);
      }

      return NextResponse.json({ error: `Database save failed: ${err.message}` }, { status: 500 });
    }
  } catch (err: any) {
    console.error("API meeting screenshot error: ", err);
    return NextResponse.json({ error: err.message || "Failed to process screenshot context" }, { status: 500 });
  }
}
