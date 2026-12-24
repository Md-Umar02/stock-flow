import type { EmailOptions } from '../interfaces/email-options.interface';

export interface WelcomeUserDetails {
  name: string;
  email: string;
  temporaryPassword: string;
  role: string;
}

const htmlEntities: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => htmlEntities[character]);
}

export function welcomeUserTemplate(
  { name, email, temporaryPassword, role }: WelcomeUserDetails,
  loginUrl: string,
): EmailOptions {
  return {
    to: email,
    subject: 'Welcome to StockFlow - Your Account Credentials',
    text: `Hello ${name},

An administrator created your StockFlow account.

Email: ${email}
Temporary password: ${temporaryPassword}
Role: ${role}

Sign in to StockFlow: ${loginUrl}

You must change your temporary password on first login. Keep your credentials private and do not share this email.

Regards,
StockFlow Team`,
    html: `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Welcome to StockFlow</title>
</head>
<body style="margin:0;background:#f1f5f9;color:#172033;font-family:Arial,sans-serif;line-height:1.5">
  <div style="padding:24px 12px">
    <div style="max-width:560px;margin:0 auto;background:#fff;border:1px solid #dbe3ed;border-radius:12px">
      <div style="padding:16px 24px;background:#17365d;color:#fff;font-size:20px;font-weight:bold;border-radius:11px 11px 0 0">StockFlow</div>
      <div style="padding:24px;overflow-wrap:anywhere">
        <h1 style="margin:0 0 16px;font-size:24px">Welcome to StockFlow</h1>
        <p>Hello ${escapeHtml(name)},</p>
        <p>An administrator created your StockFlow account.</p>
        <div style="padding:16px;background:#f1f5f9;border-radius:8px">
          <strong>Email:</strong> ${escapeHtml(email)}<br>
          <strong>Temporary password:</strong> <code>${escapeHtml(temporaryPassword)}</code><br>
          <strong>Role:</strong> ${escapeHtml(role)}
        </div>
        <p><a href="${escapeHtml(loginUrl)}" style="display:inline-block;padding:10px 16px;background:#17365d;color:#fff;border-radius:6px;text-decoration:none">Sign in to StockFlow</a></p>
        <p>You must change your temporary password on first login. Keep your credentials private and do not share this email.</p>
        <p>Regards,<br>StockFlow Team</p>
      </div>
    </div>
  </div>
</body>
</html>`,
  };
}
