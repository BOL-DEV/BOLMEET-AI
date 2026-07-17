import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { searchMemories } from "@/services/ai/memory/retrieval";
import { buildChatContextPrompt } from "@/services/ai/chat/context-builder";
import { getGeminiChatStream } from "@/services/ai/chat/chat-agent";

/**
 * GET /api/chat/messages?conversationId=[id]
 * Retrieves conversation message history.
 */
export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    const userId = session?.user?.id;
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const conversationId = searchParams.get("conversationId");

    if (!conversationId) {
      return NextResponse.json({ error: "conversationId is required" }, { status: 400 });
    }

    // session.user.id is the db user id directly
    const dbUser = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!dbUser) {
      return NextResponse.json({ error: "Unauthorized user session" }, { status: 403 });
    }

    // Verify conversation ownership
    const conversation = await prisma.chatConversation.findUnique({
      where: { id: conversationId },
    });

    if (!conversation || conversation.userId !== dbUser.id) {
      return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
    }

    const messages = await prisma.chatMessage.findMany({
      where: { conversationId },
      orderBy: { createdAt: "asc" },
    });

    return NextResponse.json({
      status: "success",
      messages: messages.map((m) => ({
        id: m.id,
        role: m.role,
        content: m.content,
        sources: m.sources,
        createdAt: m.createdAt,
      })),
    });
  } catch (err: any) {
    console.error("[API Messages GET] Failed to fetch message history:", err);
    return NextResponse.json(
      { error: err.message || "Failed to retrieve conversation history" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/chat/messages
 * Sends a message, retrieves semantic memories, and streams the AI response back.
 * Body: { conversationId: string, content: string }
 */
export async function POST(req: NextRequest) {
  try {
    // 1. Authenticate session
    const session = await auth();
    const userId = session?.user?.id;
    if (!userId) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
    }

    const body = await req.json();
    const { conversationId, content } = body;

    if (!conversationId || !content) {
      return new Response(JSON.stringify({ error: "conversationId and content are required" }), { status: 400 });
    }

    // 2. Resolve db user via session.user.id (direct db id)
    const dbUser = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!dbUser) {
      return new Response(JSON.stringify({ error: "Unauthorized session user" }), { status: 403 });
    }

    const conversation = await prisma.chatConversation.findUnique({
      where: { id: conversationId },
    });

    if (!conversation || conversation.userId !== dbUser.id) {
      return new Response(JSON.stringify({ error: "Conversation not found" }), { status: 404 });
    }

    // 3. Fetch top 8 relevant vector memories across the organization boundary
    const memories = await searchMemories(content, conversation.organizationId, 8);

    // 4. Fetch the last 10 dialog history records
    const historyDb = await prisma.chatMessage.findMany({
      where: { conversationId },
      orderBy: { createdAt: "desc" },
      take: 10,
    });

    const history = historyDb
      .reverse()
      .map((msg) => ({
        role: msg.role,
        content: msg.content,
      }));

    const userMsg = await prisma.chatMessage.create({
      data: {
        conversationId,
        role: "user",
        content,
        sources: memories as any,
      },
    });

    // 6. Build context and call Gemini streaming API
    const contextPrompt = buildChatContextPrompt(content, memories, history);
    const geminiRes = await getGeminiChatStream(contextPrompt);

    if (!geminiRes.body) {
      throw new Error("No readable stream response body returned from Gemini API");
    }

    const reader = geminiRes.body.getReader();
    const decoder = new TextDecoder("utf-8");
    const encoder = new TextEncoder();

    // Stream transformation structure
    const stream = new ReadableStream({
      async start(controller) {
        let buffer = "";
        let lastEmittedLength = 0;
        let accumulatedAssistantText = "";

        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            buffer += decoder.decode(value, { stream: true });

            // Extract text occurrences from json arrays stream
            let totalText = "";
            const matches = buffer.matchAll(/"text"\s*:\s*"((?:[^"\\]|\\.)*)"/g);
            for (const match of matches) {
              try {
                const decoded = JSON.parse(`"${match[1]}"`);
                totalText += decoded;
              } catch (_) {}
            }

            if (totalText.length > lastEmittedLength) {
              const incrementalText = totalText.substring(lastEmittedLength);
              lastEmittedLength = totalText.length;
              accumulatedAssistantText += incrementalText;

              // Write to client using Server-Sent Events (SSE) format
              controller.enqueue(
                encoder.encode(`data: ${JSON.stringify({ text: incrementalText })}\n\n`)
              );
            }
          }

          // Save completed assistant response to database
          if (accumulatedAssistantText.trim().length > 0) {
            await prisma.chatMessage.create({
              data: {
                conversationId,
                role: "assistant",
                content: accumulatedAssistantText,
              },
            });
          }

          // Close the stream
          controller.close();
        } catch (streamError: any) {
          console.error("[Messages Stream] Error reading chunks:", streamError);
          controller.error(streamError);
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        "Connection": "keep-alive",
      },
    });
  } catch (err: any) {
    console.error("[API Messages POST] Chat message creation failed:", err);
    return new Response(
      JSON.stringify({ error: err.message || "Failed to process message" }),
      { status: 500 }
    );
  }
}
