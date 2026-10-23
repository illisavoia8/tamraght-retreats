import { PaymentKind, PaymentRecordStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import { isAutomaticSplitLive, paymentCapability } from "@/lib/payments/capability";
import { createDestinationSplitCheckout } from "@/lib/payments/connect-adapter";
import { ingestStripeWebhook } from "@/lib/payments/stripe-adapter";
import type {
  DestinationSplitInput,
  PaymentService,
  RecordBookingPaymentInput,
  RecordCommissionPaidInput,
  RecordListingFeePaymentInput,
  RefundInput,
} from "@/lib/payments/types";
import { activateListingPeriod } from "@/lib/payments/listing-fees";
import { applyConfirmedPayment, applyRefundToBooking } from "@/lib/bookings/finance";
import { splitPaymentAmount } from "@/lib/payments/split";
import { decimalToNumber } from "@/lib/payments/commissions";

function requireReference(reference: string) {
  const value = reference.trim();
  if (value.length < 3) {
    throw new Error("A payment reference of at least 3 characters is required.");
  }
  return value;
}

class MarketplacePaymentService implements PaymentService {
  capability() {
    return paymentCapability();
  }

  async recordBookingPayment(input: RecordBookingPaymentInput) {
    const booking = await prisma.booking.findUnique({
      where: { id: input.bookingId },
      include: { payments: true },
    });
    if (!booking) throw new Error("Booking not found");
    if (input.amount <= 0) throw new Error("Amount must be positive");

    const alreadyCommissioned = booking.payments
      .filter((row) => row.status === "CONFIRMED")
      .reduce((sum, row) => sum + row.commissionAmount, 0);
    const alreadyOrganizer = booking.payments
      .filter((row) => row.status === "CONFIRMED")
      .reduce((sum, row) => sum + row.organizerShareAmount, 0);
    const rate = decimalToNumber(booking.commissionRatePercent) ?? 0;
    const split = splitPaymentAmount({
      paymentGross: input.amount,
      ratePercent: rate,
      remainingCommission: booking.commissionAmount - alreadyCommissioned,
      remainingOrganizerShare: booking.organizerGrossAmount - booking.commissionAmount - alreadyOrganizer,
    });
    const splitLive = isAutomaticSplitLive();

    const payment = await prisma.payment.create({
      data: {
        bookingId: booking.id,
        kind: input.kind as PaymentKind,
        provider: splitLive ? "STRIPE_CONNECT" : "EXTERNAL",
        providerRef: input.idempotencyKey || `pay-${booking.id}-${Date.now()}`,
        idempotencyKey: input.idempotencyKey,
        status: input.recordedBy.isAdmin ? "CONFIRMED" : "PENDING_CONFIRMATION",
        grossAmount: input.amount,
        currency: input.currency,
        processingFee: split.providerFee,
        commissionAmount: split.platformShare,
        organizerShareAmount: split.organizerShare,
        platformShareAmount: split.platformShare,
        applicationFeeAmount: split.applicationFee,
        splitStatus: splitLive ? "PREPARED" : "NOT_LIVE",
        payoutNote: splitLive
          ? "Organizer share is allocated to the connected account; bank payout follows the provider schedule."
          : "Accounting split only. No live connected-account transfer was executed.",
        method: "EXTERNAL",
        reference: requireReference(input.reference),
        proofStorageKey: input.proofStorageKey,
        collectedBy: "PLATFORM",
        recordedByUserId: input.recordedBy.userId,
        notes: input.notes,
        confirmedAt: input.recordedBy.isAdmin ? new Date() : null,
      },
    });

    await writeAudit({
      actorId: input.recordedBy.userId,
      action: input.recordedBy.isAdmin ? "payment.recorded" : "payment.reported",
      entity: "Payment",
      entityId: payment.id,
      metadata: { bookingId: booking.id, amount: input.amount, kind: input.kind, platformShare: split.platformShare },
    });

    if (payment.status === "CONFIRMED") {
      await applyConfirmedPayment(payment.id);
    }

    return { paymentId: payment.id };
  }

  async recordListingFeePayment(input: RecordListingFeePaymentInput) {
    const row = await prisma.listingPublication.findUnique({
      where: { id: input.listingPublicationId },
    });
    if (!row) throw new Error("Listing publication not found");

    const payment = await prisma.payment.create({
      data: {
        listingPublicationId: row.id,
        kind: "LISTING_FEE",
        provider: "EXTERNAL",
        providerRef: input.idempotencyKey || `lf-${row.id}-${Date.now()}`,
        idempotencyKey: input.idempotencyKey,
        status: input.recordedBy.isAdmin ? "CONFIRMED" : "PENDING_CONFIRMATION",
        grossAmount: input.amount,
        currency: input.currency,
        method: "EXTERNAL",
        reference: requireReference(input.reference),
        proofStorageKey: input.proofStorageKey,
        collectedBy: "PLATFORM",
        recordedByUserId: input.recordedBy.userId,
        notes: input.notes,
        confirmedAt: input.recordedBy.isAdmin ? new Date() : null,
        splitStatus: "NOT_LIVE",
      },
    });

    await writeAudit({
      actorId: input.recordedBy.userId,
      action: "listing_fee.payment_recorded",
      entity: "Payment",
      entityId: payment.id,
      metadata: { listingPublicationId: row.id, amount: input.amount },
    });

    if (payment.status === "CONFIRMED") {
      await prisma.listingPublication.update({
        where: { id: row.id },
        data: { status: "PAID", paidAt: new Date() },
      });
      await activateListingPeriod(row.id);
    }

    return { paymentId: payment.id };
  }

  async markCommissionPaid(_input: RecordCommissionPaidInput) {
    throw new Error(
      "Organizers are not invoiced a second 20%. The guest 20% paid to the company is the commission, after manual verification.",
    );
  }

  async recordRefund(input: RefundInput) {
    const booking = await prisma.booking.findUnique({ where: { id: input.bookingId } });
    if (!booking) throw new Error("Booking not found");
    if (input.amount <= 0) throw new Error("Refund must be positive");
    if (input.amount > booking.paidAmount - booking.refundedAmount) {
      throw new Error("Refund exceeds paid remainder");
    }

    const refund = await prisma.refund.create({
      data: {
        bookingId: booking.id,
        paymentId: input.paymentId,
        amount: input.amount,
        currency: input.currency,
        reason: input.reason,
        status: "RECORDED",
        method: "EXTERNAL",
        reference: input.reference,
        recordedByUserId: input.recordedBy.userId,
      },
    });

    await applyRefundToBooking(booking.id, input.amount, input.providerFeeRefunded ?? 0);
    await writeAudit({
      actorId: input.recordedBy.userId,
      action: "refund.recorded",
      entity: "Refund",
      entityId: refund.id,
      metadata: { bookingId: booking.id, amount: input.amount },
    });
    return { refundId: refund.id };
  }

  async createHostedCheckout(input: {
    purpose: "listing_fee" | "booking";
    amount: number;
    currency: string;
    successUrl: string;
    cancelUrl: string;
    metadata: Record<string, string>;
    connectedAccountId?: string;
    applicationFeeAmount?: number;
  }) {
    if (input.purpose === "booking") {
      return this.createDestinationSplitCheckout({
        amount: input.amount,
        currency: input.currency,
        connectedAccountId: input.connectedAccountId || "",
        applicationFeeAmount: input.applicationFeeAmount ?? 0,
        successUrl: input.successUrl,
        cancelUrl: input.cancelUrl,
        metadata: { ...input.metadata, purpose: input.purpose },
      });
    }
    const capability = this.capability();
    return {
      available: false as const,
      reason:
        capability.blocker ||
        "Hosted listing-fee checkout is prepared but not activated for this platform.",
    };
  }

  async createDestinationSplitCheckout(input: DestinationSplitInput) {
    return createDestinationSplitCheckout(input);
  }

  async handleWebhook(rawBody: string, signature: string | null) {
    return ingestStripeWebhook(rawBody, signature);
  }
}

export function getPaymentService(): PaymentService {
  return new MarketplacePaymentService();
}

export async function confirmExternalPayment(paymentId: string, actorId: string) {
  const payment = await prisma.payment.update({
    where: { id: paymentId },
    data: { status: "CONFIRMED" satisfies PaymentRecordStatus, confirmedAt: new Date() },
  });
  if (payment.bookingId) {
    await applyConfirmedPayment(payment.id);
  }
  if (payment.listingPublicationId) {
    await prisma.listingPublication.update({
      where: { id: payment.listingPublicationId },
      data: { status: "PAID", paidAt: new Date() },
    });
    await activateListingPeriod(payment.listingPublicationId);
  }
  await writeAudit({
    actorId,
    action: "payment.confirmed",
    entity: "Payment",
    entityId: paymentId,
  });
}

export async function failExternalPayment(paymentId: string, actorId: string, reason: string) {
  await prisma.payment.update({
    where: { id: paymentId },
    data: { status: "FAILED", failureReason: reason },
  });
  await writeAudit({
    actorId,
    action: "payment.failed",
    entity: "Payment",
    entityId: paymentId,
    metadata: { reason },
  });
}
