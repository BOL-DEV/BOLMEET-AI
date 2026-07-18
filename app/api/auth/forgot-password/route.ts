import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { sendPasswordResetEmail } from "@/lib/email";

const schema = z.object({
  email: z.string().email(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Valid email is required." }, { status: 400 });
    }

    const { email } = parsed.data;

    const user = await prisma.user.findUnique({ where: { email } });

    // Always return success to prevent email enumeration
    if (!user) {
      return NextResponse.json({ success: true });
    }

    // Generate secure token
    const token = crypto.randomBytes(32).toString("hex");
    const expires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    // Store token in VerificationToken table
    await prisma.verificationToken.upsert({
      where: { identifier_token: { identifier: email, token: "reset" } },
      update: { token, expires },
      create: { identifier: email, token, expires },
    });

    try {
      await sendPasswordResetEmail({ to: email, token });
    } catch (emailErr) {
      console.error("[Forgot Password API] Failed to send password reset email (non-fatal):", emailErr);
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error("[Forgot Password API] Error:", err);
    return NextResponse.json({ error: "Failed to process request." }, { status: 500 });
  }
}
