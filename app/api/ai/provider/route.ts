import { NextResponse } from "next/server";

export async function GET() {
  const hasQwen = !!process.env.QWEN_API_KEY;
  const hasGemini = !!process.env.GEMINI_API_KEY;

  if (hasQwen) {
    return NextResponse.json({
      provider: "Qwen 2.5",
      model: "qwen-max",
      description: "Autonomous reasoning engine"
    });
  } else if (hasGemini) {
    return NextResponse.json({
      provider: "Gemini 1.5 Flash",
      model: "gemini-1.5-flash",
      description: "Fallback reasoning model"
    });
  } else {
    return NextResponse.json({
      provider: "None",
      model: "unconfigured",
      description: "No AI integration configured"
    });
  }
}
