import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { searchMemories } from "@/services/ai/memory/retrieval";

/**
 * GET /api/meeting/memory-test?query=[query]&organizationId=[id]
 * Endpoint to test semantic retrieval across an organization's memories.
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const query = searchParams.get("query");
  const orgIdParam = searchParams.get("organizationId");

  if (!query) {
    return NextResponse.json({ error: "query parameter is required" }, { status: 400 });
  }

  try {
    let organizationId = orgIdParam;
    if (!organizationId || organizationId === "null" || organizationId === "undefined") {
      const defaultOrg = await prisma.organization.findFirst();
      organizationId = defaultOrg?.id || null;
    }

    if (!organizationId) {
      return NextResponse.json({ 
        error: "No organizationId found. Please set up a workspace first." 
      }, { status: 400 });
    }

    // Call semantic retrieval service
    const results = await searchMemories(query, organizationId, 8);

    return NextResponse.json({
      status: "success",
      organizationId,
      results,
    });
  } catch (err: any) {
    console.error("[API Memory Test GET] Search failed:", err);
    return NextResponse.json(
      { error: err.message || "Failed to search organization memories semantically" },
      { status: 500 }
    );
  }
}
