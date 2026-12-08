/**
 * Optional email adapter (plan v0.2.0). OFF by default: without config the
 * app behaves exactly as before and every send is a no-op. Two providers,
 * chosen by which env var is set (both need EMAIL_FROM):
 *
 * - Resend: RESEND_API_KEY (plain HTTPS, no extra dependency)
 * - SMTP:   SMTP_URL (smtps://user:pass@host:465, via nodemailer)
 *
 * Live credentials are operator config and never live in the repo.
 */

export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
};

export type EmailTransport = (message: EmailMessage) => Promise<void>;

export type EmailSendResult =
  | { sent: true }
  | { sent: false; reason: "not_configured" };

export type EmailConfig = {
  from: string;
  provider: "resend" | "smtp";
};

/** Returns the active email config, or null when email is disabled. */
export function emailConfig(): EmailConfig | null {
  const from = process.env.EMAIL_FROM?.trim();
  if (!from) return null;
  if (process.env.RESEND_API_KEY) return { from, provider: "resend" };
  if (process.env.SMTP_URL) return { from, provider: "smtp" };
  return null;
}

export function isEmailConfigured(): boolean {
  return emailConfig() !== null;
}

/** Builds the transport for the active config. Exported for tests. */
export async function buildTransport(config: EmailConfig): Promise<EmailTransport> {
  if (config.provider === "resend") {
    const apiKey = process.env.RESEND_API_KEY as string;
    return async (message) => {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: config.from,
          to: message.to,
          subject: message.subject,
          text: message.text,
        }),
      });
      if (!response.ok) {
        throw new Error(`Resend send failed: HTTP ${response.status}`);
      }
    };
  }
  const { default: nodemailer } = await import("nodemailer");
  const transporter = nodemailer.createTransport(process.env.SMTP_URL);
  return async (message) => {
    await transporter.sendMail({
      from: config.from,
      to: message.to,
      subject: message.subject,
      text: message.text,
    });
  };
}

/**
 * Sends one message. Without config this is a no-op so the app behaves
 * exactly as if the feature did not exist. A transport can be injected
 * (tests); then config is not consulted.
 */
export async function sendEmail(
  message: EmailMessage,
  transport?: EmailTransport,
): Promise<EmailSendResult> {
  if (transport) {
    await transport(message);
    return { sent: true };
  }
  const config = emailConfig();
  if (!config) return { sent: false, reason: "not_configured" };
  const built = await buildTransport(config);
  await built(message);
  return { sent: true };
}
