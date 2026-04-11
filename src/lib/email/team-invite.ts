import { resend } from "./resend";
import { escapeHtml } from "@/lib/utils/html-escape";

interface TeamInviteData {
  name: string;
  email: string;
  password: string;
  role: string;
  propertyName: string;
  loginUrl: string;
}

export async function sendTeamInviteEmail(data: TeamInviteData) {
  if (!resend) {
    return;
  }

  const { name, email, password, role, propertyName, loginUrl } = data;
  const safeName = escapeHtml(name);
  const safePropertyName = escapeHtml(propertyName);
  const safeRole = escapeHtml(role);

  await resend.emails.send({
    from: "Bedly <onboarding@resend.dev>",
    to: email,
    subject: `You've been invited to ${propertyName}`,
    html: `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin:0;padding:0;background-color:#f5f0e8;font-family:'DM Sans',system-ui,sans-serif;">
  <div style="max-width:480px;margin:40px auto;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.08);">

    <!-- Header -->
    <div style="background:#222;padding:32px;text-align:center;">
      <h1 style="margin:0;color:#fff;font-size:22px;font-weight:700;">${safePropertyName}</h1>
      <p style="margin:8px 0 0;color:#999;font-size:14px;">Team Invitation</p>
    </div>

    <!-- Body -->
    <div style="padding:32px;">
      <p style="margin:0 0 16px;font-size:16px;color:#222;">Hi ${safeName},</p>

      <p style="margin:0 0 24px;font-size:15px;color:#555;line-height:1.6;">
        You've been added as a <strong>${safeRole}</strong> at ${safePropertyName}.
        You can now access the dashboard to view and manage your tasks.
      </p>

      <!-- Credentials box -->
      <div style="background:#f8f6f3;border-radius:12px;padding:20px;margin:0 0 24px;">
        <p style="margin:0 0 12px;font-size:13px;font-weight:600;color:#888;text-transform:uppercase;letter-spacing:1px;">Your login credentials</p>
        <table style="width:100%;font-size:15px;color:#222;">
          <tr>
            <td style="padding:4px 0;color:#888;width:80px;">Email</td>
            <td style="padding:4px 0;font-weight:600;">${email}</td>
          </tr>
          <tr>
            <td style="padding:4px 0;color:#888;">Password</td>
            <td style="padding:4px 0;font-weight:600;font-family:monospace;background:#fff;padding:4px 8px;border-radius:6px;border:1px solid #e5e0d8;">${password}</td>
          </tr>
        </table>
      </div>

      <!-- CTA -->
      <div style="text-align:center;margin:0 0 24px;">
        <a href="${loginUrl}" style="display:inline-block;background:#222;color:#fff;font-size:15px;font-weight:600;padding:14px 32px;border-radius:999px;text-decoration:none;">
          Log in to Dashboard
        </a>
      </div>

      <p style="margin:0;font-size:13px;color:#999;line-height:1.5;">
        We recommend changing your password after your first login.
        If you didn't expect this invitation, you can ignore this email.
      </p>
    </div>

    <!-- Footer -->
    <div style="border-top:1px solid #f0ebe3;padding:20px 32px;text-align:center;">
      <p style="margin:0;font-size:12px;color:#bbb;">
        ${safePropertyName} — Powered by Bedly
      </p>
    </div>
  </div>
</body>
</html>
    `.trim(),
  });
}
