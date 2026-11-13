import { BookingMode, PaymentScheduleKind } from "@prisma/client";
import { prisma } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import { nextBookingRef, nextEnquiryRef } from "@/lib/refs";
import { notifyUser } from "@/lib/notify";
import { dispatchEmail } from "@/lib/email/dispatch";
import { buildQuote, decimalToNumber } from "@/lib/payments/commissions";
import { ACTIVE_BOOKING, expireHolds, releaseHold, spotsForBooking, takeInventory } from "@/lib/bookings/inventory";
import { env } from "@/lib/env";
import { guestPaymentPublicCopy, guestPaymentTimingCopy } from "@/lib/payments/copy";
import {
  computeTwoShareSchedule,
  ENQUIRY_LIFECYCLE,
  platformPaymentReference,
  SHARE_STATUS,
} from "@/lib/payments/two-share";
import { getCommercialConfig } from "@/lib/settings";
import { bookingMailtoHref, getOfficialBookingEmail, retreatPublicUrl } from "@/lib/email/booking-contact";
import { formatDateRange } from "@/lib/format";

export type CreateBookingInput = {
  guestId: string;
  retreatId: string;
  editionId: string;
  pricingOptionId: string;
  roomId?: string | null;
  guestCount: number;
  extraIds: string[];
  leadName: string;
  leadEmail: string;
  leadPhone?: string;
  dietary?: string;
  requestMessage?: string;
  termsAccepted: boolean;
  guests: Array<{ fullName: string; email?: string; dietary?: string }>;
};

function hoursFromNow(hours: number) {
  return new Date(Date.now() + hours * 60 * 60 * 1000);
}

export async function createBooking(input: CreateBookingInput) {
  await expireHolds();

  if (!input.termsAccepted) {
    throw new Error("You must accept the booking terms.");
  }
  if (input.guestCount < 1) {
    throw new Error("At least one guest is required.");
  }

  const retreat = await prisma.retreat.findUnique({
    where: { id: input.retreatId },
    include: {
      organizer: { include: { commissionOverride: true, payoutProfile: true, user: true } },
      extras: true,
      inclusions: true,
      cancellationPolicy: true,
    },
  });
  if (!retreat || !retreat.isListed || retreat.status !== "PUBLISHED") {
    throw new Error("This retreat is not open for booking.");
  }

  const edition = await prisma.retreatEdition.findUnique({ where: { id: input.editionId } });
  if (!edition || edition.retreatId !== retreat.id) {
    throw new Error("Choose a valid departure.");
  }

  const option = await prisma.pricingOption.findUnique({ where: { id: input.pricingOptionId } });
  if (!option || option.editionId !== edition.id) {
    throw new Error("Choose a valid room.");
  }

  const selectedExtras = retreat.extras.filter((extra) => input.extraIds.includes(extra.id));
  const spots = spotsForBooking(input.guestCount, option.occupancy, option.priceBasis);
  const packageAmount =
    option.priceBasis === "PER_ROOM" ? option.priceAmount * spots : option.priceAmount * input.guestCount;
  const extrasAmount = selectedExtras.reduce((sum, extra) => {
    const qty = extra.perPerson ? input.guestCount : 1;
    return sum + extra.priceAmount * qty;
  }, 0);
  const extrasCommissionable = selectedExtras.reduce((sum, extra) => {
    if (!extra.commissionable) return sum;
    const qty = extra.perPerson ? input.guestCount : 1;
    return sum + extra.priceAmount * qty;
  }, 0);

  const quote = await buildQuote(
    {
      packageAmount,
      extrasAmount,
      extrasCommissionableAmount: extrasCommissionable,
      retreatCommissionPercent: decimalToNumber(retreat.commissionRatePercent),
      organizerCommissionPercent: decimalToNumber(retreat.organizer.commissionOverride?.ratePercent),
      retreatGuestFeeEnabled: retreat.guestFeeEnabled,
      extrasInBase: retreat.extrasCommissionable,
      discountsInBase: retreat.discountsCommissionable,
      taxesInBase: retreat.taxesCommissionable,
    },
    {
      kind: retreat.paymentSchedule,
      depositPercent: decimalToNumber(retreat.depositPercent),
    },
  );

  if (quote.guestFeeEnabled && quote.guestFeeAmount > 0 && !quote.guestFeeRatePercent && quote.guestFeeRatePercent !== 0) {
    throw new Error("Guest fee is enabled but no rate is defined.");
  }

  const config = await getCommercialConfig();
  const schedule = computeTwoShareSchedule({
    startDate: edition.startDate,
    windowDays: config.balanceDueDaysBefore,
  });
  const expiresAt = hoursFromNow(
    retreat.bookingMode === "INSTANT" ? retreat.instantPayByHours : retreat.requestPayByHours,
  );

  const alreadyOpen = await prisma.booking.findFirst({
    where: {
      guestId: input.guestId,
      editionId: edition.id,
      status: { in: [...ACTIVE_BOOKING] },
    },
    select: { publicRef: true },
  });
  if (alreadyOpen) {
    throw new Error(`You already have an open booking ${alreadyOpen.publicRef} for these dates.`);
  }

  const hold = await takeInventory({
    editionId: edition.id,
    pricingOptionId: option.id,
    spots,
    expiresAt,
  });

  try {
    const publicRef = await nextBookingRef();
    const instant = retreat.bookingMode === "INSTANT";
    const booking = await prisma.booking.create({
      data: {
        publicRef,
        guestId: input.guestId,
        organizerId: retreat.organizerId,
        retreatId: retreat.id,
        editionId: edition.id,
        pricingOptionId: option.id,
        roomId: input.roomId || option.roomId,
        guestCount: input.guestCount,
        status: instant ? "AWAITING_PAYMENT" : "REQUESTED",
        paymentStatus: instant ? (schedule.bothPaymentsDueImmediately ? "UNPAID" : "DEPOSIT_DUE") : "UNPAID",
        transferStatus: "NOT_APPLICABLE",
        mode: retreat.bookingMode,
        paymentSchedule: retreat.paymentSchedule,
        currency: option.currency,
        packageAmount: quote.packageAmount,
        extrasAmount: quote.extrasAmount,
        discountAmount: quote.discountAmount,
        taxAmount: quote.taxAmount,
        guestFeeAmount: quote.guestFeeAmount,
        guestFeeRatePercent: quote.guestFeeRatePercent,
        customerTotal: quote.customerTotal,
        commissionableBase: quote.commissionableBase,
        commissionRatePercent: quote.commissionRatePercent ?? 0,
        commissionAmount: quote.commissionAmount,
        commissionSource: quote.commissionSource,
        rateDefined: quote.rateDefined,
        providerCostAmount: quote.providerCostAmount,
        refundedAmount: 0,
        organizerGrossAmount: quote.organizerGrossAmount,
        organizerNetAmount: quote.organizerNetAmount,
        remainderAmount: 0,
        depositAmount: 0,
        balanceAmount: quote.organizerBalanceAmount,
        amountDueNow: quote.platformShareAmount,
        paidAmount: 0,
        commissionWithheldAmount: 0,
        organizerAllocatedAmount: 0,
        providerFeeNonRefundableAmount: 0,
        collectedBy: "TWO_SHARE",
        platformShareAmount: quote.platformShareAmount,
        organizerBalanceAmount: quote.organizerBalanceAmount,
        platformShareStatus: SHARE_STATUS.NOT_REQUESTED,
        organizerShareStatus: SHARE_STATUS.NOT_REQUESTED,
        platformPaymentReference: platformPaymentReference(publicRef),
        bothPaymentsDueImmediately: schedule.bothPaymentsDueImmediately,
        balanceDueDaysBeforeSnapshot: schedule.windowDays,
        heldPendingPlatformShare: instant,
        platformShareDueAt: schedule.platformShareDueAt,
        organizerShareDueAt: schedule.organizerShareDueAt,
        enquiryLifecycle: instant ? ENQUIRY_LIFECYCLE.GUEST_ACCEPTED : ENQUIRY_LIFECYCLE.ENQUIRY,
        guestAcceptedSummaryAt: instant ? new Date() : null,
        acceptedAt: instant ? new Date() : null,
        platformShareFiscalLabel: config.platformShareFiscalLabel || "platform 20% share",
        cancellationPolicySnapshot: retreat.cancellationPolicy?.description,
        retreatSnapshot: {
          title: retreat.title,
          slug: retreat.slug,
          organizer: retreat.organizer.displayName,
          startDate: edition.startDate,
          endDate: edition.endDate,
        },
        pricingSnapshot: {
          option: option.name,
          occupancy: option.occupancy,
          priceAmount: option.priceAmount,
          priceBasis: option.priceBasis,
        },
        inclusionsSnapshot: retreat.inclusions.map((item) => item.label),
        conditionsSnapshot: {
          conditions: retreat.conditions,
          cancellationType: retreat.cancellationType,
          bookingMode: retreat.bookingMode,
          paymentSchedule: retreat.paymentSchedule,
        },
        financialSnapshot: {
          ...quote,
          timing: {
            windowDays: schedule.windowDays,
            bothPaymentsDueImmediately: schedule.bothPaymentsDueImmediately,
            platformShareDueAt: schedule.platformShareDueAt.toISOString(),
            organizerShareDueAt: schedule.organizerShareDueAt.toISOString(),
            platformShareAmount: quote.platformShareAmount,
            organizerBalanceAmount: quote.organizerBalanceAmount,
            startDate: edition.startDate.toISOString(),
            note: "Deadlines are recomputed and frozen when the guest accepts the summary.",
          },
        },
        requestMessage: input.requestMessage,
        termsAcceptedAt: new Date(),
        payByAt: schedule.platformShareDueAt,
        depositDueAt: schedule.platformShareDueAt,
        balanceDueAt: schedule.organizerShareDueAt,
        expiresAt,
        guests: {
          create: [
            {
              fullName: input.leadName,
              email: input.leadEmail,
              phone: input.leadPhone,
              dietary: input.dietary,
              isLeadGuest: true,
            },
            ...input.guests
              .filter((guest) => guest.fullName.trim())
              .map((guest) => ({
                fullName: guest.fullName,
                email: guest.email,
                dietary: guest.dietary,
                isLeadGuest: false,
              })),
          ],
        },
        extras: {
          create: selectedExtras.map((extra) => ({
            extraId: extra.id,
            name: extra.name,
            amount: extra.priceAmount * (extra.perPerson ? input.guestCount : 1),
            quantity: extra.perPerson ? input.guestCount : 1,
            perPerson: extra.perPerson,
            currency: extra.currency,
          })),
        },
        commission: quote.rateDefined
          ? {
              create: {
                organizerId: retreat.organizerId,
                ratePercent: quote.commissionRatePercent ?? 0,
                amount: quote.commissionAmount,
                currency: option.currency,
                status: "PROJECTED",
                source: quote.commissionSource,
                dueAt: null,
              },
            }
          : undefined,
      },
    });

    await prisma.inventoryHold.update({
      where: { id: hold.id },
      data: { bookingId: booking.id },
    });

    await prisma.conversation.upsert({
      where: { bookingId: booking.id },
      update: {},
      create: {
        bookingId: booking.id,
        guestId: input.guestId,
        organizerId: retreat.organizerId,
      },
    });

    await writeAudit({
      actorId: input.guestId,
      action: instant ? "booking.instant_requested" : "booking.enquired",
      entity: "Booking",
      entityId: booking.id,
      metadata: { publicRef, editionId: edition.id, mode: retreat.bookingMode },
    });

    await notifyUser({
      userId: retreat.organizer.userId,
      type: "booking",
      title: instant ? "New booking (spots held)" : "New booking request",
      body: publicRef,
      href: `/host/bookings/${booking.id}`,
    });
    await notifyUser({
      userId: input.guestId,
      type: "booking",
      title: instant ? "Booking recorded — payment next" : "Request recorded",
      body: publicRef,
      href: `/account/bookings/${booking.id}`,
    });
    const admins = await prisma.user.findMany({ where: { isAdmin: true, status: "ACTIVE" }, select: { id: true } });
    await Promise.all(
      admins.map((admin) =>
        notifyUser({
          userId: admin.id,
          type: "booking",
          title: "Booking needs follow-up",
          body: publicRef,
          href: `/admin/bookings`,
        }),
      ),
    );

    const guest = await prisma.user.findUnique({ where: { id: input.guestId } });
    if (guest) {
      await dispatchEmail({
        template: "booking_request",
        to: guest.email,
        subject: instant ? `Booking ${publicRef} recorded` : `Request ${publicRef} received`,
        entity: "Booking",
        entityId: booking.id,
        idempotencyKey: `booking-guest-${booking.id}`,
        html: instant
          ? `<p>Your booking ${publicRef} is recorded. Spots are held while we send payment instructions. Email is not payment confirmation.</p><p>${guestPaymentTimingCopy(config.balanceDueDaysBefore)}</p><p><a href="${env.siteUrl}/account/bookings/${booking.id}">View booking</a></p>`
          : `<p>Your request ${publicRef} is recorded. This is not a confirmed hold and not a payment. Availability still needs confirmation.</p><p>${guestPaymentTimingCopy(config.balanceDueDaysBefore)}</p><p><a href="${env.siteUrl}/account/bookings/${booking.id}">View booking</a></p>`,
      });
    }
    await dispatchEmail({
      template: "booking_request",
      to: retreat.organizer.user.email,
      subject: instant ? `Booking ${publicRef}` : `Request ${publicRef}`,
      entity: "Booking",
      entityId: booking.id,
      idempotencyKey: `booking-host-${booking.id}`,
      html: instant
        ? `<p>${publicRef} is recorded with spots held. Send or wait for 20% payment instructions. Email is not a confirmed payment.</p><p><a href="${env.siteUrl}/host/bookings/${booking.id}">Open booking</a></p>`
        : `<p>${publicRef} needs availability confirmation. Email is not a confirmed booking.</p><p><a href="${env.siteUrl}/host/bookings/${booking.id}">Open booking</a></p>`,
    });

    return booking;
  } catch (error) {
    await releaseHold(hold.id);
    throw error;
  }
}

export async function acceptRequest(bookingId: string, organizerUserId: string) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { organizer: { include: { user: true } }, guest: true, retreat: true, hold: true },
  });
  if (!booking || booking.organizer.userId !== organizerUserId) {
    throw new Error("Booking not found");
  }
  if (booking.status !== "REQUESTED") {
    throw new Error("This request can no longer be accepted.");
  }

  const payBy = hoursFromNow(booking.retreat.requestPayByHours);
  await prisma.booking.update({
    where: { id: bookingId },
    data: {
      status: "ACCEPTED",
      paymentStatus: "UNPAID",
      acceptedAt: new Date(),
      enquiryLifecycle: ENQUIRY_LIFECYCLE.AVAILABILITY_CONFIRMED,
      payByAt: payBy,
      expiresAt: payBy,
    },
  });
  if (booking.hold) {
    await prisma.inventoryHold.update({
      where: { bookingId },
      data: { expiresAt: payBy },
    });
  }

  await writeAudit({
    actorId: organizerUserId,
    action: "booking.accepted",
    entity: "Booking",
    entityId: bookingId,
  });
  await dispatchEmail({
    template: "booking_accepted",
    to: booking.guest.email,
    subject: `Request accepted · ${booking.publicRef}`,
    entity: "Booking",
    entityId: bookingId,
    idempotencyKey: `accepted-${bookingId}`,
    html: `<p>Availability for ${booking.publicRef} was confirmed. This is not yet a held reservation and not a payment.</p><p>${guestPaymentPublicCopy()}</p>`,
  });
  await notifyUser({
    userId: booking.guestId,
    type: "booking",
    title: "Request accepted",
    body: booking.publicRef,
    href: `/account/bookings/${bookingId}`,
  });
}

export async function declineRequest(bookingId: string, organizerUserId: string, reason?: string) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { organizer: true, guest: true, hold: true },
  });
  if (!booking || booking.organizer.userId !== organizerUserId) {
    throw new Error("Booking not found");
  }
  if (booking.status !== "REQUESTED") {
    throw new Error("This request can no longer be declined.");
  }
  await prisma.booking.update({
    where: { id: bookingId },
    data: { status: "DECLINED", declinedAt: new Date(), guestPaymentNotes: reason },
  });
  if (booking.hold) {
    await releaseHold(booking.hold.id);
  }
  await writeAudit({
    actorId: organizerUserId,
    action: "booking.declined",
    entity: "Booking",
    entityId: bookingId,
    metadata: { reason },
  });
  await dispatchEmail({
    template: "booking_rejected",
    to: booking.guest.email,
    subject: `Request declined · ${booking.publicRef}`,
    entity: "Booking",
    entityId: bookingId,
    idempotencyKey: `declined-${bookingId}`,
    html: `<p>Your request ${booking.publicRef} was declined.${reason ? ` ${reason}` : ""}</p>`,
  });
}

export async function cancelBooking(bookingId: string, actorId: string, reason?: string) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { hold: true, guest: true, organizer: { include: { user: true } } },
  });
  if (!booking) throw new Error("Booking not found");
  await prisma.booking.update({
    where: { id: bookingId },
    data: { status: "CANCELLED", cancelledAt: new Date(), guestPaymentNotes: reason },
  });
  if (booking.hold && booking.hold.status === "ACTIVE") {
    await releaseHold(booking.hold.id);
  }
  await writeAudit({
    actorId,
    action: "booking.cancelled",
    entity: "Booking",
    entityId: bookingId,
    metadata: { reason },
  });
  await notifyUser({
    userId: booking.organizer.userId,
    type: "booking",
    title: "Booking cancelled",
    body: booking.publicRef,
    href: `/host/bookings/${bookingId}`,
  });
  await notifyUser({
    userId: booking.guestId,
    type: "booking",
    title: "Booking cancelled",
    body: booking.publicRef,
    href: `/account/bookings/${bookingId}`,
  });
  await dispatchEmail({
    template: "cancellation",
    to: booking.guest.email,
    subject: `Booking cancelled · ${booking.publicRef}`,
    entity: "Booking",
    entityId: bookingId,
    idempotencyKey: `cancel-${bookingId}`,
    html: `<p>Booking ${booking.publicRef} was cancelled.${reason ? ` ${reason}` : ""}</p>`,
  });
}

export async function recordEnquiry(input: {
  userId?: string | null;
  name: string;
  email: string;
  phone?: string;
  retreatId: string;
  editionId?: string;
  pricingOptionId?: string;
  guests: number;
  message?: string;
}) {
  const retreat = await prisma.retreat.findUnique({
    where: { id: input.retreatId },
    include: { editions: { include: { pricingOptions: true } } },
  });
  if (!retreat || !retreat.isListed) throw new Error("This retreat is not open for enquiry.");
  const edition = input.editionId
    ? retreat.editions.find((item) => item.id === input.editionId)
    : retreat.editions[0];
  const option = input.pricingOptionId
    ? edition?.pricingOptions.find((item) => item.id === input.pricingOptionId)
    : edition?.pricingOptions[0];
  const publicRef = await nextEnquiryRef();
  const datesLabel = edition ? formatDateRange(edition.startDate, edition.endDate) : undefined;
  const enquiry = await prisma.enquiry.create({
    data: {
      publicRef,
      retreatId: retreat.id,
      editionId: edition?.id,
      pricingOptionId: option?.id,
      organizerId: retreat.organizerId,
      userId: input.userId || null,
      name: input.name,
      email: input.email,
      phone: input.phone,
      guests: Math.max(1, input.guests || 1),
      selectedRoom: option?.name,
      datesLabel,
      retreatUrl: retreatPublicUrl(retreat.slug),
      message: input.message || "Contact us to book",
      status: "NEW",
    },
  });
  return {
    enquiry,
    mailto: (() => {
      const official = getOfficialBookingEmail();
      if (!official) return null;
      return bookingMailtoHref({
        email: official,
        title: retreat.title,
        url: retreatPublicUrl(retreat.slug),
        dates: datesLabel,
        guests: input.guests,
        room: option?.name,
      });
    })(),
  };
}

export { BookingMode, PaymentScheduleKind };
