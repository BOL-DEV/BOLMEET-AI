import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_SERVER_HOST,
  port: Number(process.env.EMAIL_SERVER_PORT) || 587,
  secure: process.env.EMAIL_SERVER_PORT === "465",
  auth: {
    user: process.env.EMAIL_SERVER_USER,
    pass: process.env.EMAIL_SERVER_PASSWORD,
  },
});

const SMTP_USER = (process.env.EMAIL_SERVER_USER || "noreply@bolmeet.ai").replace(/['"]/g, "").trim();
const FROM = `BOLMEET AI <${SMTP_USER}>`;
const APP_URL = (process.env.NEXTAUTH_URL || "http://localhost:3000").replace(/['"]/g, "").trim();

// ----------------------------------------------------------------
// Send Organization Invitation Email
// ----------------------------------------------------------------
export async function sendInviteEmail({
  to,
  inviterName,
  orgName,
  token,
}: {
  to: string;
  inviterName: string;
  orgName: string;
  token: string;
}) {
  const link = `${APP_URL}/invite/${token}`;

  await transporter.sendMail({
    from: FROM,
    to,
    subject: `${inviterName} invited you to join ${orgName} on BOLMEET AI`,
    text: `Hello!\n\n${inviterName} has invited you to join the workspace "${orgName}" on BOLMEET AI.\n\nTo accept this invitation, please open the following link in your browser:\n${link}\n\nThis invitation link expires in 7 days.\n\nBest regards,\nBOLMEET AI Team`,
    html: `
<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;background:#09090b;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <div style="max-width:560px;margin:40px auto;background:#111113;border:1px solid #27272a;border-radius:12px;overflow:hidden;">
    <div style="background:linear-gradient(135deg,#16a34a,#15803d);padding:32px 40px;">
      <div style="display:flex;align-items:center;gap:10px;">
        <div style="width:36px;height:36px;background:rgba(255,255,255,0.15);border-radius:8px;display:flex;align-items:center;justify-content:center;">
          <span style="color:white;font-weight:900;font-size:18px;">B</span>
        </div>
        <span style="color:white;font-weight:800;font-size:16px;letter-spacing:-0.3px;">BOLMEET AI</span>
      </div>
    </div>

    <div style="padding:40px;">
      <h1 style="margin:0 0 8px;color:#fafafa;font-size:22px;font-weight:700;">You're invited! 🎉</h1>
      <p style="margin:0 0 24px;color:#a1a1aa;font-size:15px;line-height:1.6;">
        <strong style="color:#e4e4e7;">${inviterName}</strong> has invited you to join
        <strong style="color:#e4e4e7;">${orgName}</strong> on BOLMEET AI — the AI-powered meeting intelligence platform.
      </p>

      <a href="${link}" style="display:inline-block;background:#16a34a;color:#fff;font-weight:700;font-size:15px;padding:14px 28px;border-radius:8px;text-decoration:none;letter-spacing:-0.2px;">
        Accept Invitation →
      </a>

      <p style="margin:24px 0 0;color:#52525b;font-size:12px;line-height:1.6;">
        Or copy this link: <a href="${link}" style="color:#4ade80;">${link}</a><br/>
        This invitation expires in 7 days.
      </p>
    </div>

    <div style="padding:20px 40px;border-top:1px solid #27272a;">
      <p style="margin:0;color:#3f3f46;font-size:11px;">
        BOLMEET AI · AI-Powered Meeting Intelligence
      </p>
    </div>
  </div>
</body>
</html>`,
  });
}

// ----------------------------------------------------------------
// Send Password Reset Email
// ----------------------------------------------------------------
export async function sendPasswordResetEmail({
  to,
  token,
}: {
  to: string;
  token: string;
}) {
  const link = `${APP_URL}/reset-password?token=${token}`;

  await transporter.sendMail({
    from: FROM,
    to,
    subject: "Reset your BOLMEET AI password",
    text: `Hello!\n\nWe received a request to reset your password for your BOLMEET AI account.\n\nPlease reset your password by opening the following link in your browser:\n${link}\n\nThis link will expire in 1 hour. If you did not make this request, you can safely ignore this email.\n\nBest regards,\nBOLMEET AI Team`,
    html: `
<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;background:#09090b;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <div style="max-width:560px;margin:40px auto;background:#111113;border:1px solid #27272a;border-radius:12px;overflow:hidden;">
    <div style="background:linear-gradient(135deg,#16a34a,#15803d);padding:32px 40px;">
      <div style="display:flex;align-items:center;gap:10px;">
        <div style="width:36px;height:36px;background:rgba(255,255,255,0.15);border-radius:8px;display:flex;align-items:center;justify-content:center;">
          <span style="color:white;font-weight:900;font-size:18px;">B</span>
        </div>
        <span style="color:white;font-weight:800;font-size:16px;">BOLMEET AI</span>
      </div>
    </div>

    <div style="padding:40px;">
      <h1 style="margin:0 0 8px;color:#fafafa;font-size:22px;font-weight:700;">Reset your password</h1>
      <p style="margin:0 0 24px;color:#a1a1aa;font-size:15px;line-height:1.6;">
        We received a request to reset your BOLMEET AI password. Click below to set a new one.
        This link expires in 1 hour.
      </p>

      <a href="${link}" style="display:inline-block;background:#16a34a;color:#fff;font-weight:700;font-size:15px;padding:14px 28px;border-radius:8px;text-decoration:none;">
        Reset Password →
      </a>

      <p style="margin:24px 0 0;color:#52525b;font-size:12px;">
        If you didn't request this, you can safely ignore this email.
      </p>
    </div>
  </div>
</body>
</html>`,
  });
}

// ----------------------------------------------------------------
// Send Email Verification
// ----------------------------------------------------------------
export async function sendVerificationEmail({
  to,
  token,
}: {
  to: string;
  token: string;
}) {
  const link = `${APP_URL}/verify-email?token=${token}`;

  await transporter.sendMail({
    from: FROM,
    to,
    subject: "Verify your BOLMEET AI email address",
    text: `Hello!\n\nThank you for signing up for BOLMEET AI.\n\nPlease verify your email address by opening the following link in your browser:\n${link}\n\nThis link will expire in 24 hours.\n\nBest regards,\nBOLMEET AI Team`,
    html: `
<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;background:#09090b;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <div style="max-width:560px;margin:40px auto;background:#111113;border:1px solid #27272a;border-radius:12px;overflow:hidden;">
    <div style="background:linear-gradient(135deg,#16a34a,#15803d);padding:32px 40px;">
      <div style="display:flex;align-items:center;gap:10px;">
        <div style="width:36px;height:36px;background:rgba(255,255,255,0.15);border-radius:8px;display:flex;align-items:center;justify-content:center;">
          <span style="color:white;font-weight:900;font-size:18px;">B</span>
        </div>
        <span style="color:white;font-weight:800;font-size:16px;">BOLMEET AI</span>
      </div>
    </div>

    <div style="padding:40px;">
      <h1 style="margin:0 0 8px;color:#fafafa;font-size:22px;font-weight:700;">Verify your email</h1>
      <p style="margin:0 0 24px;color:#a1a1aa;font-size:15px;line-height:1.6;">
        Click the button below to verify your email address and activate your BOLMEET AI account.
      </p>

      <a href="${link}" style="display:inline-block;background:#16a34a;color:#fff;font-weight:700;font-size:15px;padding:14px 28px;border-radius:8px;text-decoration:none;">
        Verify Email →
      </a>

      <p style="margin:24px 0 0;color:#52525b;font-size:12px;">
        This link expires in 24 hours.
      </p>
    </div>
  </div>
</body>
</html>`,
  });
}

// ----------------------------------------------------------------
// Send Welcome / Migration Email to existing users
// ----------------------------------------------------------------
export async function sendMigrationEmail({
  to,
  name,
  token,
}: {
  to: string;
  name: string;
  token: string;
}) {
  const link = `${APP_URL}/reset-password?token=${token}`;

  await transporter.sendMail({
    from: FROM,
    to,
    subject: "Important: Set your new BOLMEET AI password",
    text: `Hi ${name},\n\nWe've upgraded BOLMEET AI's authentication system to be more secure.\n\nYour account history is fully preserved. Please set your new password by opening the following link in your browser:\n${link}\n\nThis link will expire in 48 hours.\n\nBest regards,\nBOLMEET AI Team`,
    html: `
<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;background:#09090b;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <div style="max-width:560px;margin:40px auto;background:#111113;border:1px solid #27272a;border-radius:12px;overflow:hidden;">
    <div style="background:linear-gradient(135deg,#16a34a,#15803d);padding:32px 40px;">
      <div style="display:flex;align-items:center;gap:10px;">
        <div style="width:36px;height:36px;background:rgba(255,255,255,0.15);border-radius:8px;display:flex;align-items:center;justify-content:center;">
          <span style="color:white;font-weight:900;font-size:18px;">B</span>
        </div>
        <span style="color:white;font-weight:800;font-size:16px;">BOLMEET AI</span>
      </div>
    </div>

    <div style="padding:40px;">
      <h1 style="margin:0 0 8px;color:#fafafa;font-size:22px;font-weight:700;">Hi ${name}, action required 🔐</h1>
      <p style="margin:0 0 16px;color:#a1a1aa;font-size:15px;line-height:1.6;">
        We've upgraded BOLMEET AI's authentication system to give you a more secure and seamless experience.
      </p>
      <p style="margin:0 0 24px;color:#a1a1aa;font-size:15px;line-height:1.6;">
        Your account and all your meeting history have been preserved. You just need to set a new password to continue.
      </p>

      <a href="${link}" style="display:inline-block;background:#16a34a;color:#fff;font-weight:700;font-size:15px;padding:14px 28px;border-radius:8px;text-decoration:none;">
        Set My Password →
      </a>

      <p style="margin:24px 0 0;color:#52525b;font-size:12px;">
        You can also sign in with Google or GitHub if you prefer. This link expires in 48 hours.
      </p>
    </div>
  </div>
</body>
</html>`,
  });
}
