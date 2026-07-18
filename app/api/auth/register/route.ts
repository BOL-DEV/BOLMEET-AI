import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { sendVerificationEmail } from "@/lib/email";

const registerSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Invalid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0].message },
        { status: 400 }
      );
    }

    const { name, email, password } = parsed.data;

    // Check if email already exists
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12);

    // Create user
    // In local development, if SMTP configuration is default/missing, auto-verify user
    const isLocalDev = process.env.EMAIL_SERVER_USER === "your@gmail.com" || !process.env.EMAIL_SERVER_USER;
    
    const user = await prisma.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
        emailVerified: isLocalDev ? new Date() : null,
      },
    });

    const verificationRequired = !isLocalDev;
    let verificationToken = "";

    if (verificationRequired) {
      verificationToken = crypto.randomBytes(32).toString("hex");
      const expires = new Date(Date.now() + 24 * 60 * 60 * 1000);

      await prisma.verificationToken.upsert({
        where: { identifier_token: { identifier: email, token: "verify" } },
        update: { token: verificationToken, expires },
        create: { identifier: email, token: verificationToken, expires },
      });

      try {
        await sendVerificationEmail({ to: email, token: verificationToken });
      } catch (emailErr) {
        console.error("[Register API] Nodemailer failed to send verification email (non-fatal):", emailErr);
      }
    }

    return NextResponse.json(
      {
        success: true,
        user: { id: user.id, email: user.email, name: user.name },
        verificationRequired,
      },
      { status: 201 }
    );
  } catch (err: any) {
    console.error("[Register API] Error:", err);
    return NextResponse.json(
      { error: "Registration failed. Please try again." },
      { status: 500 }
    );
  }
}
