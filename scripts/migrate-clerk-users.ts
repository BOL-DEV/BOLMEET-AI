/**
 * BOLMEET AI — Clerk → Auth.js User Migration Script
 *
 * This script preserves all existing user records (name, email, avatar)
 * and sends password-reset emails so users can set a new password.
 *
 * Run with: npx tsx scripts/migrate-clerk-users.ts
 */

import { PrismaClient } from "@prisma/client";
import nodemailer from "nodemailer";
import crypto from "crypto";

const prisma = new PrismaClient();

const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_SERVER_HOST,
  port: Number(process.env.EMAIL_SERVER_PORT) || 587,
  secure: process.env.EMAIL_SERVER_PORT === "465",
  auth: {
    user: process.env.EMAIL_SERVER_USER,
    pass: process.env.EMAIL_SERVER_PASSWORD,
  },
});

const APP_URL = process.env.NEXTAUTH_URL || "http://localhost:3000";
const FROM = process.env.EMAIL_FROM || "BOLMEET AI <noreply@bolmeet.ai>";

async function sendMigrationEmail(to: string, name: string, token: string) {
  const link = `${APP_URL}/reset-password?token=${token}`;
  try {
    await transporter.sendMail({
      from: FROM,
      to,
      subject: "Important: Set your new BOLMEET AI password",
      html: `
<html>
<body style="margin:0;padding:0;background:#09090b;font-family:sans-serif;">
  <div style="max-width:560px;margin:40px auto;background:#111113;border:1px solid #27272a;border-radius:12px;overflow:hidden;">
    <div style="background:linear-gradient(135deg,#16a34a,#15803d);padding:32px 40px;">
      <span style="color:white;font-weight:900;font-size:20px;">BOLMEET AI</span>
    </div>
    <div style="padding:40px;">
      <h1 style="margin:0 0 8px;color:#fafafa;font-size:22px;font-weight:700;">Hi ${name}, action required 🔐</h1>
      <p style="margin:0 0 16px;color:#a1a1aa;font-size:15px;line-height:1.6;">
        We've upgraded BOLMEET AI's authentication system. Your account and all your data have been preserved.
        You just need to set a new password to continue.
      </p>
      <a href="${link}" style="display:inline-block;background:#16a34a;color:#fff;font-weight:700;font-size:15px;padding:14px 28px;border-radius:8px;text-decoration:none;">
        Set My Password →
      </a>
      <p style="margin:24px 0 0;color:#52525b;font-size:12px;">
        Or copy: ${link}<br/>Expires in 48 hours. You can also sign in with Google or GitHub.
      </p>
    </div>
  </div>
</body>
</html>`,
    });
    return true;
  } catch (err) {
    console.error(`  ✗ Email failed for ${to}:`, err);
    return false;
  }
}

async function main() {
  console.log("=".repeat(60));
  console.log("BOLMEET AI — Clerk → Auth.js Migration Script");
  console.log("=".repeat(60));
  console.log("");

  // Count all users
  const totalUsers = await prisma.user.count();
  console.log(`📊 Total users found: ${totalUsers}`);
  console.log("");

  if (totalUsers === 0) {
    console.log("No users to migrate. Exiting.");
    return;
  }

  const users = await prisma.user.findMany({
    select: { id: true, name: true, email: true, image: true },
    orderBy: { createdAt: "asc" },
  });

  let emailsSent = 0;
  let emailsFailed = 0;
  let tokensCreated = 0;

  console.log("🔄 Processing users...\n");

  for (const user of users) {
    process.stdout.write(`  Processing ${user.email}... `);

    // Generate a reset token (48-hour expiry for migration)
    const token = crypto.randomBytes(32).toString("hex");
    const expires = new Date(Date.now() + 48 * 60 * 60 * 1000);

    try {
      // Store reset token in VerificationToken table
      await prisma.verificationToken.upsert({
        where: { token },
        update: { expires },
        create: {
          identifier: user.email,
          token,
          expires,
        },
      });
      tokensCreated++;

      // Send migration email
      const sent = await sendMigrationEmail(
        user.email,
        user.name || "there",
        token
      );

      if (sent) {
        emailsSent++;
        console.log("✓ Token created + email sent");
      } else {
        emailsFailed++;
        console.log(`⚠ Token created, email failed. Reset link: ${APP_URL}/reset-password?token=${token}`);
      }
    } catch (err) {
      emailsFailed++;
      console.error(`✗ Failed:`, err);
    }
  }

  console.log("\n" + "=".repeat(60));
  console.log("Migration Summary");
  console.log("=".repeat(60));
  console.log(`✅ Total users:       ${totalUsers}`);
  console.log(`✅ Tokens created:    ${tokensCreated}`);
  console.log(`✅ Emails sent:       ${emailsSent}`);
  if (emailsFailed > 0) {
    console.log(`⚠  Email failures:    ${emailsFailed}`);
  }
  console.log("\nMigration complete. Users will receive password reset emails.");
  console.log("They can also sign in with Google or GitHub if they prefer.\n");
}

main()
  .catch((err) => {
    console.error("Migration failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
