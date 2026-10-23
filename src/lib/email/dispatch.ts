import { prisma } from "@/lib/db";
import { getEmailService } from "@/lib/email";
import { brandedEmail } from "@/lib/email/templates";
import { env } from "@/lib/env";

export async function dispatchEmail(input: {
  template: string;
  to: string;
  subject: string;
  html: string;
  entity?: string;
  entityId?: string;
  idempotencyKey: string;
  actorId?: string;
}) {
  const existing = await prisma.emailDispatch.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
  });
  if (existing?.status === "SENT") {
    return { reused: true, id: existing.id };
  }

  const row =
    existing ??
    (await prisma.emailDispatch.create({
      data: {
        template: input.template,
        to: input.to,
        subject: input.subject,
        entity: input.entity,
        entityId: input.entityId,
        idempotencyKey: input.idempotencyKey,
        status: "PENDING",
        actorId: input.actorId,
      },
    }));

  try {
    await getEmailService().send({
      to: input.to,
      subject: input.subject,
      html: brandedEmail({
        title: input.subject,
        body: input.html,
      }),
    });
    await prisma.emailDispatch.update({
      where: { id: row.id },
      data: {
        status: "SENT",
        attempts: { increment: 1 },
        sentAt: new Date(),
        lastError: null,
      },
    });
    return { reused: false, id: row.id };
  } catch (error) {
    await prisma.emailDispatch.update({
      where: { id: row.id },
      data: {
        status: "FAILED",
        attempts: { increment: 1 },
        lastError: error instanceof Error ? error.message : "send_failed",
      },
    });
    throw error;
  }
}

export async function resendEmail(id: string, actorId?: string) {
  const row = await prisma.emailDispatch.findUnique({ where: { id } });
  if (!row) throw new Error("Email not found");
  const retryKey = `${row.idempotencyKey}::resend-${Date.now()}`;
  return dispatchEmail({
    template: row.template,
    to: row.to,
    subject: row.subject,
    html: `<p>This is a resend of the original message.</p><p>Open the related page on ${env.siteName} for the current status.</p>`,
    entity: row.entity ?? undefined,
    entityId: row.entityId ?? undefined,
    idempotencyKey: retryKey,
    actorId,
  });
}

export async function retryFailedEmail(id: string, actorId?: string) {
  const row = await prisma.emailDispatch.findUnique({ where: { id } });
  if (!row) throw new Error("Email not found");
  if (row.status === "SENT") return { reused: true, id: row.id };
  return dispatchEmail({
    template: row.template,
    to: row.to,
    subject: row.subject,
    html: `<p>This message is being retried. Check ${env.siteName} for the current record.</p>`,
    entity: row.entity ?? undefined,
    entityId: row.entityId ?? undefined,
    idempotencyKey: row.idempotencyKey,
    actorId,
  });
}
