import { NextRequest, NextResponse } from "next/server";
import { processAndSaveTranscript } from "@/services/ai/transcription/processor";
import { handleNewTranscriptSegment } from "@/services/realtime/transcript-stream";

export async function POST(req: NextRequest) {
  try {
    const payload = await req.json();
    const { meetingId, speakerName, content, startTime, endTime, confidence } = payload;

    if (!meetingId || !speakerName || !content) {
      return NextResponse.json({ error: "meetingId, speakerName, and content are required fields" }, { status: 400 });
    }

    console.log(`[API Transcript] Saving segment for meeting: ${meetingId}, Speaker: ${speakerName}`);

    const savedRecord = await processAndSaveTranscript({
      meetingId,
      speakerName,
      content,
      startTime: Number(startTime) || 0,
      endTime: Number(endTime) || 0,
      confidence: Number(confidence) || 1.0,
    });

    if (!savedRecord) {
      return NextResponse.json({ error: "Transcript segment was filtered or not saved" }, { status: 400 });
    }

    // Run real-time AI copilot analyzer
    let newEvents: any[] = [];
    try {
      newEvents = await handleNewTranscriptSegment(meetingId, savedRecord);
    } catch (realtimeErr) {
      console.error("[API Transcript] Background real-time AI event check failed:", realtimeErr);
    }

    return NextResponse.json({
      success: true,
      newEvents,
      data: {
        id: savedRecord.id,
        meetingId: savedRecord.meetingId,
        speakerName: savedRecord.speakerName,
        content: savedRecord.content,
        startTime: savedRecord.startTime,
        endTime: savedRecord.endTime,
        confidence: savedRecord.confidence,
        createdAt: savedRecord.createdAt.toISOString(),
      },
    });
  } catch (err: any) {
    console.error("[API Transcript] Failed to save segment:", err);
    return NextResponse.json({ error: err.message || "Failed to persist transcript segment" }, { status: 500 });
  }
}

