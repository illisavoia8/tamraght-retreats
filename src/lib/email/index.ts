import { env } from "@/lib/env";

export type EmailMessage = {
  to: string;
  subject: string;
  html: string;
};

export interface EmailService {
  send(message: EmailMessage): Promise<void>;
}

class ConsoleEmailService implements EmailService {
  async send(message: EmailMessage) {
    console.info("[email:console]", message.subject, "→", message.to);
    console.info(message.html);
  }
}

class ResendEmailService implements EmailService {
  constructor(private readonly apiKey: string) {}

  async send(message: EmailMessage) {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: env.emailFrom,
        to: [message.to],
        subject: message.subject,
        html: message.html,
      }),
    });

    if (!response.ok) {
      throw new Error(`Resend failed: ${response.status}`);
    }
  }
}

export function getEmailService(): EmailService {
  if (env.resendApiKey) {
    return new ResendEmailService(env.resendApiKey);
  }
  return new ConsoleEmailService();
}
