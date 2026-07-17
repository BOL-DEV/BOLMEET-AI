import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    const token = req.nextUrl.searchParams.get("token");

    if (!token) {
      return NextResponse.json({ error: "Verification token is required." }, { status: 400 });
    }

    const record = await prisma.verificationToken.findUnique({
      where: { token },
    });

    if (!record) {
      return NextResponse.json({ error: "Invalid or expired verification link." }, { status: 400 });
    }

    if (record.expires < new Date()) {
      await prisma.verificationToken.delete({ where: { token } });
      return NextResponse.json({ error: "Verification link has expired." }, { status: 400 });
    }

    const user = await prisma.user.findUnique({ where: { email: record.identifier } });

    if (!user) {
      await prisma.verificationToken.delete({ where: { token } });
      return NextResponse.json({ error: "Account not found." }, { status: 404 });
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { emailVerified: new Date() },
    });

    await prisma.verificationToken.delete({ where: { token } });

    return NextResponse.json({
      success: true,
      message: "Your email is verified. You can complete your workspace setup now.",
    });
  } catch (error) {
    console.error("[Verify Email API] Error:", error);
    return NextResponse.json({ error: "Failed to verify email." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = typeof body.email === "string" ? body.email.trim() : "";

    if (!email) {
      return NextResponse.json({ error: "Email is required." }, { status: 400 });
    }

    const user = await prisma.user.findUnique({ where: { email } });

    if (!user) {
      return NextResponse.json({ success: true });
    }

    const token = crypto.randomBytes(32).toString("hex");
    const expires = new Date(Date.now() + 24 * 60 * 60 * 1000);

    await prisma.verificationToken.upsert({
      where: { identifier_token: { identifier: email, token: "verify" } },
      update: { token, expires },
      create: { identifier: email, token, expires },
    });

    return NextResponse.json({ success: true, token });
  } catch (error) {
    console.error("[Verify Email API] Error:", error);
    return NextResponse.json({ error: "Failed to create verification token." }, { status: 500 });
  }
}