import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import { dispatchEmail } from "@/lib/email/dispatch";
import { env } from "@/lib/env";
import { notifyUser } from "@/lib/notify";
import {
  GUEST_CONTACT_TO_BOOK_COPY,
  guestPaymentTimingCopy,
  ORGANIZER_TWO_SHARE_COPY,
} from "@/lib/payments/copy";
import {
  canMarkBookingConfirmed,
  computeTwoShareSchedule,
  ENQUIRY_LIFECYCLE,
  isConfirmedHold,
  organizerAgreementAccepted,
  paymentInstructionGate,
  platformPaymentReference,
  SHARE_STATUS,
} from "@/lib/payments/two-share";
import { getCommercialConfig } from "@/lib/settings";
import { formatMoney } from "@/lib/utils";
import { consumeHold } from "@/lib/bookings/inventory";

function isoDate(value: Date | null | undefined) {
  return value ? value.toISOString().slice(0, 10) : "—";
}

function snapshotWithTiming(
  existing: unknown,
  extra: Record<string, unknown>,
): Prisma.InputJsonValue {
  const base = existing && typeof existing === "object" ? { ...(existing as Record<string, unknown>) } : {};
  return { ...base, ...extra } as Prisma.InputJsonValue;
}

async function loadBooking(bookingId: string) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      guest: true,
      retreat: true,
      edition: true,
      organizer: { include: { user: true } },
      pricingOption: true,
      commission: true,
    },
  });
  if (!booking) throw new Error("Booking not found");
  return booking;
}

function amountsBlock(booking: {
  customerTotal: number;
  platformShareAmount: number;
  organizerBalanceAmount: number;
  currency: string;
  platformShareDueAt: Date | null;
  organizerShareDueAt: Date | null;
  bothPaymentsDueImmediately: boolean;
  balanceDueDaysBeforeSnapshot: number | null;
  platformPaymentReference: string | null;
  platformShareFiscalLabel: string | null;
}) {
  const windowDays = booking.balanceDueDaysBeforeSnapshot ?? 30;
  const fiscal = booking.platformShareFiscalLabel || "platform 20% share";
  return `<ul>
    <li>Total (one price): ${formatMoney(booking.customerTotal, booking.currency)}</li>
    <li>${fiscal}: ${formatMoney(booking.platformShareAmount, booking.currency)} due ${isoDate(booking.platformShareDueAt)} · ref ${booking.platformPaymentReference ?? "—"}</li>
    <li>Organizer 80%: ${formatMoney(booking.organizerBalanceAmount, booking.currency)} due ${isoDate(booking.organizerShareDueAt)}</li>
    <li>Timing: ${
      booking.bothPaymentsDueImmediately
        ? `both payments due immediately (within ${windowDays} days of start)`
        : `20% holds the reservation after verification; 80% due ${windowDays} days before start`
    }</li>
  </ul>`;
}

export async function confirmAvailability(bookingId: string, actorId: string) {
  const booking = await loadBooking(bookingId);
  if (booking.enquiryLifecycle !== ENQUIRY_LIFECYCLE.ENQUIRY && booking.status !== "REQUESTED") {
    throw new Error("Availability can only be confirmed from an open enquiry.");
  }
  await prisma.booking.update({
    where: { id: bookingId },
    data: {
      status: "ACCEPTED",
      acceptedAt: new Date(),
      enquiryLifecycle: ENQUIRY_LIFECYCLE.AVAILABILITY_CONFIRMED,
    },
  });
  await writeAudit({
    actorId,
    action: "booking.availability_confirmed",
    entity: "Booking",
    entityId: bookingId,
  });
}

export async function sendBookingSummary(bookingId: string, actorId: string) {
  const booking = await loadBooking(bookingId);
  const config = await getCommercialConfig();
  if (booking.enquiryLifecycle === ENQUIRY_LIFECYCLE.ENQUIRY) {
    throw new Error("Confirm availability before sending a payment summary.");
  }
  const html = `<p>Availability is confirmed for ${booking.publicRef} · ${booking.retreat.title}.</p>
    ${amountsBlock(booking)}
    <p>${guestPaymentTimingCopy(config.balanceDueDaysBefore)}</p>
    <p>${config.customerTermsConfigured ? config.customerBookingTerms : "Customer payment terms will be attached once configured."}</p>
    <p>Applicable cancellation conditions: ${booking.cancellationPolicySnapshot || booking.retreat.conditions || "To be confirmed in writing. The 20% is not automatically non-refundable."}</p>
    <p>Who refunds which share, if a cancellation is later agreed, will be recorded on the booking. No invented penalties apply.</p>`;
  await dispatchEmail({
    template: "booking_accepted",
    to: booking.guest.email,
    subject: `Booking summary · ${booking.publicRef}`,
    entity: "Booking",
    entityId: bookingId,
    idempotencyKey: `summary-${bookingId}-${Date.now()}`,
    actorId,
    html,
  });
  await prisma.booking.update({
    where: { id: bookingId },
    data: {
      enquiryLifecycle: ENQUIRY_LIFECYCLE.SUMMARY_SENT,
      summarySentAt: new Date(),
    },
  });
  await writeAudit({
    actorId,
    action: "booking.summary_sent",
    entity: "Booking",
    entityId: bookingId,
  });
}

export async function recordGuestAcceptedSummary(bookingId: string, actorId: string) {
  const booking = await loadBooking(bookingId);
  if (booking.enquiryLifecycle === ENQUIRY_LIFECYCLE.ENQUIRY && booking.status === "REQUESTED") {
    throw new Error("Availability must be confirmed before the guest accepts the summary.");
  }
  const config = await getCommercialConfig();
  const asOf = new Date();
  const schedule = computeTwoShareSchedule({
    startDate: booking.edition.startDate,
    asOf,
    windowDays: booking.balanceDueDaysBeforeSnapshot ?? config.balanceDueDaysBefore,
  });
  const existingSnap = booking.financialSnapshot;
  await prisma.booking.update({
    where: { id: bookingId },
    data: {
      guestAcceptedSummaryAt: asOf,
      enquiryLifecycle: ENQUIRY_LIFECYCLE.GUEST_ACCEPTED,
      status: "AWAITING_PAYMENT",
      paymentStatus: schedule.bothPaymentsDueImmediately ? "UNPAID" : "DEPOSIT_DUE",
      heldPendingPlatformShare: true,
      bothPaymentsDueImmediately: schedule.bothPaymentsDueImmediately,
      balanceDueDaysBeforeSnapshot: schedule.windowDays,
      platformShareDueAt: schedule.platformShareDueAt,
      organizerShareDueAt: schedule.organizerShareDueAt,
      payByAt: schedule.platformShareDueAt,
      depositDueAt: schedule.platformShareDueAt,
      balanceDueAt: schedule.organizerShareDueAt,
      financialSnapshot: snapshotWithTiming(existingSnap, {
        timing: {
          windowDays: schedule.windowDays,
          bothPaymentsDueImmediately: schedule.bothPaymentsDueImmediately,
          platformShareDueAt: schedule.platformShareDueAt.toISOString(),
          organizerShareDueAt: schedule.organizerShareDueAt.toISOString(),
          platformShareAmount: booking.platformShareAmount,
          organizerBalanceAmount: booking.organizerBalanceAmount,
          startDate: booking.edition.startDate.toISOString(),
          frozenAt: asOf.toISOString(),
        },
      }),
    },
  });
  await writeAudit({
    actorId,
    action: "booking.guest_accepted_summary",
    entity: "Booking",
    entityId: bookingId,
    metadata: schedule,
  });
  await notifyUser({
    userId: booking.organizer.userId,
    type: "booking",
    title: "Guest accepted the summary",
    body: booking.publicRef,
    href: `/host/bookings/${bookingId}`,
  });
}

export async function sendPlatformShareInstructions(bookingId: string, actorId: string) {
  const booking = await loadBooking(bookingId);
  if (!booking.guestAcceptedSummaryAt) {
    throw new Error("The guest must accept the summary before payment instructions are sent.");
  }
  const gate = await paymentInstructionGate({
    organizerAgreementAccepted: organizerAgreementAccepted(booking.organizer),
  });
  if (!gate.enabled) {
    throw new Error(gate.reasons.join(" "));
  }
  const bank = gate.bank;
  const html = `<p>Please pay the ${gate.fiscalLabel} for ${booking.publicRef}.</p>
    ${amountsBlock(booking)}
    <p>Pay only the 20% share below to the company account. Do not add extra fees unless they are already listed.</p>
    <ul>
      <li>Account holder: ${bank.accountHolder}</li>
      <li>IBAN: ${bank.iban}</li>
      <li>BIC: ${bank.bic || "—"}</li>
      <li>Bank: ${bank.bankName || "—"}</li>
      <li>Currency: ${bank.currency}</li>
      <li>Payment reference (required): ${booking.platformPaymentReference}</li>
      <li>Fee / FX rules: ${bank.feesFxRules}</li>
    </ul>
    <p>${gate.customerTerms}</p>
    <p>This email does not confirm payment or hold the reservation. We mark the hold only after manual verification of the credit.</p>
    ${
      booking.bothPaymentsDueImmediately
        ? `<p>Because this booking is within ${booking.balanceDueDaysBeforeSnapshot ?? 30} days of the start date, the 80% organizer share is also due immediately. You will receive separate organizer-balance instructions. The booking is not confirmed until both payments are verified.</p>`
        : `<p>The 80% organizer balance is due on ${isoDate(booking.organizerShareDueAt)}. Instructions for that transfer follow after the 20% is verified.</p>`
    }`;
  await dispatchEmail({
    template: "payment_reminder",
    to: booking.guest.email,
    subject: `20% payment instructions · ${booking.publicRef}`,
    entity: "Booking",
    entityId: bookingId,
    idempotencyKey: `platform-share-${bookingId}-${Date.now()}`,
    actorId,
    html,
  });
  await prisma.booking.update({
    where: { id: bookingId },
    data: {
      enquiryLifecycle: ENQUIRY_LIFECYCLE.PLATFORM_INSTRUCTIONS_SENT,
      platformInstructionsSentAt: new Date(),
      platformShareStatus: SHARE_STATUS.INSTRUCTIONS_SENT,
      financialSnapshot: snapshotWithTiming(booking.financialSnapshot, {
        platformBank: {
          accountHolder: bank.accountHolder,
          iban: bank.iban,
          bic: bank.bic,
          bankName: bank.bankName,
          currency: bank.currency,
          feesFxRules: bank.feesFxRules,
          sentAt: new Date().toISOString(),
        },
      }),
    },
  });
  await notifyUser({
    userId: booking.guestId,
    type: "payment",
    title: "20% payment instructions",
    body: booking.publicRef,
    href: `/account/bookings/${bookingId}`,
  });
  await writeAudit({
    actorId,
    action: "booking.platform_share_instructions_sent",
    entity: "Booking",
    entityId: bookingId,
  });
}

export async function verifyPlatformShare(bookingId: string, actorId: string, form: { confirm: boolean; reference?: string }) {
  if (!form.confirm) throw new Error("Manual confirmation is required. Email or a receipt does not verify this payment.");
  const booking = await loadBooking(bookingId);
  if (booking.platformShareStatus === SHARE_STATUS.VERIFIED) {
    throw new Error("The 20% share is already verified.");
  }
  const now = new Date();
  const nextLifecycle = booking.bothPaymentsDueImmediately
    ? ENQUIRY_LIFECYCLE.PLATFORM_VERIFIED
    : ENQUIRY_LIFECYCLE.HELD;
  const held = isConfirmedHold({
    platformShareStatus: SHARE_STATUS.VERIFIED,
    organizerShareStatus: booking.organizerShareStatus,
    bothPaymentsDueImmediately: booking.bothPaymentsDueImmediately,
  });
  await prisma.payment.create({
    data: {
      bookingId,
      kind: "PLATFORM_SHARE",
      provider: "COMPANY_BANK",
      status: "CONFIRMED",
      grossAmount: booking.platformShareAmount,
      currency: booking.currency,
      commissionAmount: booking.platformShareAmount,
      platformShareAmount: booking.platformShareAmount,
      organizerShareAmount: 0,
      method: "BANK_TRANSFER",
      reference: form.reference || booking.platformPaymentReference,
      collectedBy: "COMPANY",
      recordedByUserId: actorId,
      confirmedAt: now,
      notes: "Manually verified 20% company credit. Not auto-confirmed from email or receipt.",
    },
  });
  await prisma.booking.update({
    where: { id: bookingId },
    data: {
      platformShareStatus: SHARE_STATUS.VERIFIED,
      platformVerifiedAt: now,
      platformVerifiedByUserId: actorId,
      heldPendingPlatformShare: !held,
      enquiryLifecycle: nextLifecycle,
      status: held ? (booking.bothPaymentsDueImmediately ? "AWAITING_PAYMENT" : "HOLD") : "AWAITING_PAYMENT",
      paymentStatus: booking.bothPaymentsDueImmediately ? "DEPOSIT_PAID" : "DEPOSIT_PAID",
      paidAmount: booking.paidAmount + booking.platformShareAmount,
    },
  });
  if (booking.commission) {
    await prisma.commission.update({
      where: { bookingId },
      data: { status: "PAID", paidAt: now, withheldAmount: 0 },
    });
  }
  await writeAudit({
    actorId,
    action: "booking.platform_share_verified",
    entity: "Booking",
    entityId: bookingId,
    metadata: { held },
  });
  await notifyUser({
    userId: booking.organizer.userId,
    type: "booking",
    title: held && !booking.bothPaymentsDueImmediately ? "20% verified — reservation held" : "20% verified — awaiting remaining verification",
    body: booking.publicRef,
    href: `/host/bookings/${bookingId}`,
  });
  await notifyUser({
    userId: booking.guestId,
    type: "payment",
    title: "20% payment verified",
    body: booking.publicRef,
    href: `/account/bookings/${bookingId}`,
  });
}

export async function sendOrganizerBalanceInstructions(bookingId: string, actorId: string, organizerInstructions?: string) {
  const booking = await loadBooking(bookingId);
  if (booking.platformShareStatus !== SHARE_STATUS.VERIFIED && !booking.bothPaymentsDueImmediately) {
    throw new Error("Verify the 20% hold payment before sending organizer-balance instructions, unless both payments are due immediately.");
  }
  if (booking.bothPaymentsDueImmediately && !booking.guestAcceptedSummaryAt) {
    throw new Error("The guest must accept the summary first.");
  }
  const instructions = (organizerInstructions || "").trim();
  const html = `<p>Pay the 80% organizer share for ${booking.publicRef} directly to the organizer.</p>
    ${amountsBlock(booking)}
    <p>${instructions || "The organizer’s payment details will be sent as agreed. Tamraght Retreats does not invent an organizer IBAN and does not collect this amount."}</p>
    <p>This email does not confirm payment. The organizer share is marked paid only after manual verification.</p>`;
  await dispatchEmail({
    template: "payment_reminder",
    to: booking.guest.email,
    subject: `80% organizer balance · ${booking.publicRef}`,
    entity: "Booking",
    entityId: bookingId,
    idempotencyKey: `organizer-share-${bookingId}-${Date.now()}`,
    actorId,
    html,
  });
  await prisma.booking.update({
    where: { id: bookingId },
    data: {
      organizerInstructionsSentAt: new Date(),
      organizerShareStatus: SHARE_STATUS.INSTRUCTIONS_SENT,
      guestPaymentNotes: instructions || booking.guestPaymentNotes,
    },
  });
  await writeAudit({
    actorId,
    action: "booking.organizer_share_instructions_sent",
    entity: "Booking",
    entityId: bookingId,
  });
}

export async function verifyOrganizerShare(bookingId: string, actorId: string, form: { confirm: boolean; reference?: string }) {
  if (!form.confirm) throw new Error("Manual confirmation is required.");
  const booking = await loadBooking(bookingId);
  const now = new Date();
  await prisma.payment.create({
    data: {
      bookingId,
      kind: "ORGANIZER_SHARE",
      provider: "ORGANIZER_DIRECT",
      status: "CONFIRMED",
      grossAmount: booking.organizerBalanceAmount,
      currency: booking.currency,
      organizerShareAmount: booking.organizerBalanceAmount,
      method: "BANK_TRANSFER",
      reference: form.reference || booking.organizerPaymentReference,
      collectedBy: "ORGANIZER",
      recordedByUserId: actorId,
      confirmedAt: now,
      notes: "Manually verified 80% organizer-direct payment.",
    },
  });
  const next = {
    platformShareStatus: booking.platformShareStatus,
    organizerShareStatus: SHARE_STATUS.VERIFIED,
    bothPaymentsDueImmediately: booking.bothPaymentsDueImmediately,
  };
  const confirmable = canMarkBookingConfirmed(next);
  await prisma.booking.update({
    where: { id: bookingId },
    data: {
      organizerShareStatus: SHARE_STATUS.VERIFIED,
      organizerShareVerifiedAt: now,
      organizerShareVerifiedByUserId: actorId,
      paidAmount: booking.paidAmount + booking.organizerBalanceAmount,
      paymentStatus: confirmable ? "PAID" : booking.paymentStatus,
      status: confirmable ? "CONFIRMED" : booking.status,
      confirmedAt: confirmable ? now : booking.confirmedAt,
      enquiryLifecycle: confirmable ? ENQUIRY_LIFECYCLE.CONFIRMED : booking.enquiryLifecycle,
      heldPendingPlatformShare: !isConfirmedHold(next),
    },
  });
  if (confirmable) {
    const hold = await prisma.inventoryHold.findUnique({ where: { bookingId } });
    if (hold) await consumeHold(hold.id);
  }
  await writeAudit({
    actorId,
    action: "booking.organizer_share_verified",
    entity: "Booking",
    entityId: bookingId,
  });
  await notifyUser({
    userId: booking.guestId,
    type: "payment",
    title: confirmable ? "Booking confirmed" : "80% payment verified",
    body: booking.publicRef,
    href: `/account/bookings/${bookingId}`,
  });
  await notifyUser({
    userId: booking.organizer.userId,
    type: "booking",
    title: confirmable ? "Booking confirmed" : "80% payment verified",
    body: booking.publicRef,
    href: `/host/bookings/${bookingId}`,
  });
}

export async function confirmHeldBooking(bookingId: string, actorId: string) {
  const booking = await loadBooking(bookingId);
  if (
    !canMarkBookingConfirmed({
      platformShareStatus: booking.platformShareStatus,
      organizerShareStatus: booking.organizerShareStatus,
      bothPaymentsDueImmediately: booking.bothPaymentsDueImmediately,
    })
  ) {
    throw new Error(
      booking.bothPaymentsDueImmediately
        ? "Inside the 30-day window, both payments must be manually verified before confirmation."
        : "The 20% company payment must be manually verified before this reservation is a confirmed hold.",
    );
  }
  const confirmed =
    booking.bothPaymentsDueImmediately || booking.organizerShareStatus === SHARE_STATUS.VERIFIED;
  await prisma.booking.update({
    where: { id: bookingId },
    data: {
      status: confirmed ? "CONFIRMED" : "HOLD",
      confirmedAt: new Date(),
      enquiryLifecycle: confirmed ? ENQUIRY_LIFECYCLE.CONFIRMED : ENQUIRY_LIFECYCLE.HELD,
      heldPendingPlatformShare: false,
    },
  });
  if (confirmed) {
    const hold = await prisma.inventoryHold.findUnique({ where: { bookingId } });
    if (hold) await consumeHold(hold.id);
  }
  await writeAudit({
    actorId,
    action: "booking.confirmed_per_agreement",
    entity: "Booking",
    entityId: bookingId,
  });
  await notifyUser({
    userId: booking.guestId,
    type: "booking",
    title: confirmed ? "Booking confirmed" : "Reservation held",
    body: booking.publicRef,
    href: `/account/bookings/${bookingId}`,
  });
  await notifyUser({
    userId: booking.organizer.userId,
    type: "booking",
    title: confirmed ? "Booking confirmed" : "Reservation held",
    body: booking.publicRef,
    href: `/host/bookings/${bookingId}`,
  });
  await dispatchEmail({
    template: "booking_accepted",
    to: booking.guest.email,
    subject: `Reservation ${booking.bothPaymentsDueImmediately ? "confirmed" : "held"} · ${booking.publicRef}`,
    entity: "Booking",
    entityId: bookingId,
    idempotencyKey: `held-${bookingId}`,
    html: `<p>Your reservation ${booking.publicRef} is ${
      booking.bothPaymentsDueImmediately || booking.organizerShareStatus === SHARE_STATUS.VERIFIED
        ? "confirmed"
        : "held"
    }.</p>${amountsBlock(booking)}<p><a href="${env.siteUrl}/account/bookings/${bookingId}">View booking</a></p>`,
  });
}

export async function recordCancellationShares(
  bookingId: string,
  actorId: string,
  notes: string,
) {
  const text = notes.trim();
  if (!text) throw new Error("Record who refunds which share. Do not invent a cancellation penalty.");
  await prisma.booking.update({
    where: { id: bookingId },
    data: { cancellationShareNotes: text },
  });
  await writeAudit({
    actorId,
    action: "booking.cancellation_shares_recorded",
    entity: "Booking",
    entityId: bookingId,
  });
}

export function publicGuestCopy() {
  return GUEST_CONTACT_TO_BOOK_COPY;
}

export function publicOrganizerCopy() {
  return ORGANIZER_TWO_SHARE_COPY;
}
