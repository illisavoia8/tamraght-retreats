import { createHmac, timingSafeEqual } from "crypto";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { isAutomaticSplitLive, paymentCapability } from "@/lib/payments/capability";
import { applyConfirmedPayment } from "@/lib/bookings/finance";

export function verifyStripeSignature(rawBody: string, signatureHeader: string, secret: string) {
  const parts = Object.fromEntries(
    signatureHeader.split(",").map((part) => {
      const [key, ...rest] = part.split("=");
      return [key, rest.join("=")];
    }),
  );
  const timestamp = parts.t;
  const expected = parts.v1;
  if (!timestamp || !expected) return false;
  const signed = `${timestamp}.${rawBody}`;
  const digest = createHmac("sha256", secret).update(signed).digest("hex");
  const a = Buffer.from(digest);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

type StripeEvent = {
  id: string;
  type: string;
  data?: {
    object?: {
      id?: string;
      payment_status?: string;
      payment_intent?: string;
      metadata?: Record<string, string>;
      amount_total?: number;
      currency?: string;
      application_fee_amount?: number | null;
      transfer_data?: { destination?: string };
      balance_transaction?: string | { fee?: number };
    };
  };
};

export async function ingestStripeWebhook(rawBody: string, signature: string | null) {
  if (!env.stripeWebhookSecret || !env.stripeSecretKey) {
    return { ok: false, reason: "Stripe webhook secret is not configured." };
  }
  if (!signature || !verifyStripeSignature(rawBody, signature, env.stripeWebhookSecret)) {
    return { ok: false, reason: "Invalid Stripe signature." };
  }

  const event = JSON.parse(rawBody) as StripeEvent;
  const existing = await prisma.webhookEvent.findUnique({
    where: { provider_providerEventId: { provider: "stripe", providerEventId: event.id } },
  });
  if (existing?.status === "PROCESSED") {
    return { ok: true, duplicate: true };
  }

  await prisma.webhookEvent.upsert({
    where: { provider_providerEventId: { provider: "stripe", providerEventId: event.id } },
    update: { type: event.type, payload: event },
    create: {
      provider: "stripe",
      providerEventId: event.id,
      type: event.type,
      payload: event,
      status: "RECEIVED",
    },
  });

  try {
    await applyVerifiedStripeEvent(event);
    await prisma.webhookEvent.update({
      where: { provider_providerEventId: { provider: "stripe", providerEventId: event.id } },
      data: { status: "PROCESSED", processedAt: new Date() },
    });
    return { ok: true, duplicate: false, capability: paymentCapability() };
  } catch (error) {
    await prisma.webhookEvent.update({
      where: { provider_providerEventId: { provider: "stripe", providerEventId: event.id } },
      data: {
        status: "FAILED",
        error: error instanceof Error ? error.message : "Webhook handler failed",
      },
    });
    throw error;
  }
}

async function applyVerifiedStripeEvent(event: StripeEvent) {
  const splitLive = isAutomaticSplitLive();
  const object = event.data?.object;
  const providerRef = object?.id;
  if (!providerRef) return;

  const paidCheckout =
    (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") &&
    object.payment_status === "paid";

  if (!paidCheckout) return;

  if (!splitLive) {
    // Signature-verified ingest only. Do not simulate a successful Connect transfer.
    return;
  }

  const payment = await prisma.payment.findFirst({
    where: { providerRef },
  });
  if (!payment || payment.status === "CONFIRMED") return;

  await prisma.payment.update({
    where: { id: payment.id },
    data: {
      status: "CONFIRMED",
      confirmedAt: new Date(),
      destinationAccountId: object.transfer_data?.destination,
      applicationFeeAmount: object.application_fee_amount ?? payment.applicationFeeAmount,
      processingFee:
        typeof object.balance_transaction === "object" ? object.balance_transaction?.fee ?? payment.processingFee : payment.processingFee,
      splitStatus: object.transfer_data?.destination ? "ALLOCATED" : "PREPARED",
      fundsAllocatedAt: object.transfer_data?.destination ? new Date() : null,
      payoutNote:
        "Organizer share allocated to the connected account if destination is present. Bank payout follows the provider schedule and is not instant.",
    },
  });

  if (payment.bookingId) {
    await applyConfirmedPayment(payment.id);
  }
}
