import * as fs from "fs";
import * as path from "path";

// Manually parse .env.local and .env files to populate process.env in stand-alone Node executions
function loadEnvFiles() {
  const paths = [
    path.join(process.cwd(), ".env.local"),
    path.join(process.cwd(), ".env")
  ];
  for (const envPath of paths) {
    if (fs.existsSync(envPath)) {
      const data = fs.readFileSync(envPath, "utf-8");
      data.split(/\r?\n/).forEach((line) => {
        const trimmed = line.trim();
        if (trimmed && !trimmed.startsWith("#")) {
          const index = trimmed.indexOf("=");
          if (index !== -1) {
            const k = trimmed.substring(0, index).trim();
            let v = trimmed.substring(index + 1).trim();
            if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
              v = v.substring(1, v.length - 1);
            }
            if (!process.env[k]) {
              process.env[k] = v;
            }
          }
        }
      });
    }
  }
}

loadEnvFiles();

import { WebSocketServer, WebSocket } from "ws";
import { parse as parseUrl } from "url";
import { DeepgramStream } from "../ai/transcription/deepgram";
import { processAndSaveTranscript } from "../ai/transcription/processor";

const PORT = 3001;

// Active rooms map matching meetingId to set of connected client sockets
const rooms = new Map<string, Set<WebSocket>>();

const server = new WebSocketServer({ port: PORT });

console.log(`🚀 Standalone Transcript WebSocket Server running on ws://localhost:${PORT}`);

// Mock conversation lines for simulation mode
const SIMULATION_SCRIPTS = [
  "Hello everyone! Welcome to the BOLMEET AI session. Let's align on today's objectives.",
  "I have synchronized our Prisma models and validated the PostgreSQL tables.",
  "Excellent! Does our video layout support responsive grid adjustments?",
  "Yes, if a member begins screen sharing, tiles automatically adapt into a vertical column.",
  "Perfect. Let's verify that the WebSocket proxy is forwarding raw audio chunks safely.",
  "I am tracking the database audit logs now to confirm transcript chunks are recorded.",
  "The real-time transcript broadcasting pipeline is fully functional.",
  "Great. Let's wrap up this part of the testing cycle. Speak to you all soon!"
];

server.on("connection", (socket, req) => {
  const parsed = parseUrl(req.url || "", true);
  const meetingId = parsed.query.meetingId as string;
  const speakerName = (parsed.query.speakerName as string) || "Guest";
  const hasKey = !!process.env.DEEPGRAM_API_KEY;
  const isSimulateParam = parsed.query.simulate === "true";
  const simulate = isSimulateParam || !hasKey;

  if (!meetingId) {
    socket.close(4000, "meetingId query parameter is required");
    return;
  }

  // 1. Join room
  if (!rooms.has(meetingId)) {
    rooms.set(meetingId, new Set());
  }
  rooms.get(meetingId)!.add(socket);

  console.log(`[Socket] User '${speakerName}' joined room '${meetingId}' - simulateQuery: ${isSimulateParam}, hasApiKey: ${hasKey}, finalMode: ${simulate ? "Simulation" : "Deepgram Live"}`);

  let deepgramStream: DeepgramStream | null = null;
  let simulationInterval: NodeJS.Timeout | null = null;

  if (simulate) {
    // SIMULATION MODE
    let scriptIdx = 0;
    let elapsedSeconds = 0;

    simulationInterval = setInterval(async () => {
      if (scriptIdx >= SIMULATION_SCRIPTS.length) {
        scriptIdx = 0; // Loop conversation
      }

      const text = SIMULATION_SCRIPTS[scriptIdx++];
      const startTime = elapsedSeconds;
      const endTime = elapsedSeconds + 4.5;
      elapsedSeconds += 6; // increment time offset

      const mockData = {
        id: `mock-trans-${Math.random().toString(36).substring(2, 9)}`,
        meetingId,
        speakerName,
        content: text,
        startTime,
        endTime,
        confidence: 0.98,
        createdAt: new Date().toISOString(),
      };

      // Persist to PostgreSQL database using our processor
      try {
        const saved = await processAndSaveTranscript({
          meetingId,
          speakerName,
          content: text,
          startTime,
          endTime,
          confidence: 0.98,
        });
        if (saved) {
          mockData.id = saved.id;
        }
      } catch (err) {
        console.error("Database save failed during simulation:", err);
      }

      // Broadcast transcript event to all sockets in the room
      broadcastToRoom(meetingId, {
        type: "TRANSCRIPT_RECEIVED",
        data: mockData,
      });

    }, 6000);

  } else {
    // DEEPGRAM LIVE MODE
    const apiKey = process.env.DEEPGRAM_API_KEY!;
    
    deepgramStream = new DeepgramStream({
      apiKey,
      sampleRate: 16000,
      onTranscript: async (response) => {
        const transcriptText = response.channel?.alternatives?.[0]?.transcript || "";
        const confidence = response.channel?.alternatives?.[0]?.confidence || 0;
        
        // Only save and broadcast non-empty finalized segments
        if (transcriptText.trim() && response.is_final) {
          const startTime = response.start || 0;
          const duration = response.duration || 0;
          const endTime = startTime + duration;

          console.log(`[Deepgram] Segment parsed: "${transcriptText}" (Confidence: ${confidence})`);

          // Persist to DB
          const savedRecord = await processAndSaveTranscript({
            meetingId,
            speakerName,
            content: transcriptText,
            startTime,
            endTime,
            confidence,
          });

          if (savedRecord) {
            broadcastToRoom(meetingId, {
              type: "TRANSCRIPT_RECEIVED",
              data: {
                id: savedRecord.id,
                meetingId,
                speakerName,
                content: savedRecord.content,
                startTime: savedRecord.startTime,
                endTime: savedRecord.endTime,
                confidence: savedRecord.confidence,
                createdAt: savedRecord.createdAt.toISOString(),
              },
            });
          }
        }
      },
      onError: (err) => {
        socket.send(JSON.stringify({ type: "ERROR", error: "Deepgram pipeline error" }));
      },
    });

    deepgramStream.connect();
  }

  // Receive messages (audio buffers in live mode, JSON commands for visual updates)
  socket.on("message", (message: any, isBinary) => {
    if (isBinary) {
      if (deepgramStream) {
        deepgramStream.sendAudio(message);
      }
    } else {
      try {
        const text = message.toString();
        const payload = JSON.parse(text);
        if (payload.type === "VISUAL_CONTEXT_SUBMITTED") {
          console.log(`[Socket] Broadcasting visual context update to room '${meetingId}'`);
          broadcastToRoom(meetingId, {
            type: "VISUAL_CONTEXT_RECEIVED",
            data: payload.data,
          });
        }
      } catch (err) {
        console.error("[Socket] Failed to parse incoming text message:", err);
      }
    }
  });

  socket.on("close", () => {
    console.log(`[Socket] User '${speakerName}' disconnected from room '${meetingId}'`);
    
    // Remove from room map
    const roomSet = rooms.get(meetingId);
    if (roomSet) {
      roomSet.delete(socket);
      if (roomSet.size === 0) {
        rooms.delete(meetingId);
      }
    }

    // Cleanup resources
    if (simulationInterval) {
      clearInterval(simulationInterval);
    }
    if (deepgramStream) {
      deepgramStream.close();
    }
  });
});

// Broadcast helper function
function broadcastToRoom(meetingId: string, payload: any) {
  const roomSet = rooms.get(meetingId);
  if (!roomSet) return;

  const rawPayload = JSON.stringify(payload);
  for (const client of roomSet) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(rawPayload);
    }
  }
}
