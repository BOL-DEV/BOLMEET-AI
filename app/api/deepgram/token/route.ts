import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  try {
    const apiKey = process.env.DEEPGRAM_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "DEEPGRAM_API_KEY is not configured in env" }, { status: 500 });
    }

    console.log("[API Deepgram Token] Retrieving temporary scoped API key...");

    // 1. Fetch the project ID list
    const projectsResponse = await fetch("https://api.deepgram.com/v1/projects", {
      headers: {
        Authorization: `Token ${apiKey}`,
      },
    });

    if (!projectsResponse.ok) {
      const errText = await projectsResponse.text();
      console.error("[API Deepgram Token] Failed to fetch Deepgram projects list:", errText);
      try {
        const parsedErr = JSON.parse(errText);
        if (parsedErr.message === "Invalid credentials") {
          return NextResponse.json({
            error: "Your Deepgram API Key is invalid or unauthorized. Please verify your DEEPGRAM_API_KEY environment variable.",
            code: "DEEPGRAM_INVALID_KEY"
          }, { status: 401 });
        }
      } catch (_) {}
      return NextResponse.json({ error: `Deepgram projects fetch failed: ${errText}` }, { status: 500 });
    }

    const projectsData = await projectsResponse.json();
    const projectId = projectsData.projects?.[0]?.project_id;

    if (!projectId) {
      console.error("[API Deepgram Token] No projects found in Deepgram projects list");
      return NextResponse.json({ error: "No projects found under configured Deepgram account" }, { status: 404 });
    }

    // 2. Request a short-lived scoped API key
    const tokenUrl = `https://api.deepgram.com/v1/projects/${projectId}/keys`;
    const tokenResponse = await fetch(tokenUrl, {
      method: "POST",
      headers: {
        Authorization: `Token ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        comment: "bolmeet-meeting-temp-key",
        scopes: ["usage:write"],
        time_to_live_in_seconds: 60,
      }),
    });

    if (!tokenResponse.ok) {
      const errText = await tokenResponse.text();
      console.error("[API Deepgram Token] Failed to create scoped key:", errText);
      try {
        const parsedErr = JSON.parse(errText);
        if (parsedErr.category === "INSUFFICIENT_PERMISSIONS") {
          return NextResponse.json({
            error: "Your Deepgram API Key lacks the required 'keys:write' scope to create ephemeral client-side tokens. Please update your API key in the Deepgram Console to have Administrator or Owner privileges.",
            code: "DEEPGRAM_INSUFFICIENT_PERMISSIONS"
          }, { status: 403 });
        }
      } catch (_) {}
      return NextResponse.json({ error: `Failed to create scoped key: ${errText}` }, { status: 500 });
    }

    const tokenData = await tokenResponse.json();
    const tempKey = tokenData.key;

    if (!tempKey) {
      return NextResponse.json({ error: "No key returned from Deepgram keys generator" }, { status: 500 });
    }

    console.log("[API Deepgram Token] Temporary key generated successfully.");
    return NextResponse.json({ key: tempKey });
  } catch (err: any) {
    console.error("[API Deepgram Token] Unexpected error: ", err);
    return NextResponse.json({ error: err.message || "Failed to generate session token" }, { status: 500 });
  }
}
