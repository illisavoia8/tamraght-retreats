import { BookingPaymentStatus, BookingStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { dispatchEmail } from "@/lib/email/dispatch";
import { notifyUser } from "@/lib/notify";
import { decimalToNumber } from "@/lib/payments/commissions";
import { reversePaymentSplit, splitPaymentAmount } from "@/lib/payments/split";
import { isAutomaticSplitLive } from "@/lib/payments/capability";

export async function applyConfirmedPayment(paymentId: string) {
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: { booking: { include: { payments: true, commission: true } } },
  });
  if (!payment?.booking || payment.status !== "CONFIRMED") return;

  const booking = payment.booking;
  const rate = decimalToNumber(booking.commissionRatePercent) ?? 0;
  const alreadyCommissioned = booking.payments
    .filter((row) => row.id !== payment.id && row.status === "CONFIRMED")
    .reduce((sum, row) => sum + row.commissionAmount, 0);
  const alreadyOrganizer = booking.payments
    .filter((row) => row.id !== payment.id && row.status === "CONFIRMED")
    .reduce((sum, row) => sum + row.organizerShareAmount, 0);

  const split =
    payment.commissionAmount || payment.organizerShareAmount
      ? {
          platformShare: payment.commissionAmount,
          organizerShare: payment.organizerShareAmount,
          providerFee: payment.processingFee,
          organizerNet: Math.max(0, payment.organizerShareAmount - payment.processingFee),
        }
      : splitPaymentAmount({
          paymentGross: payment.grossAmount,
          ratePercent: rate,
          remainingCommission: booking.commissionAmount - alreadyCommissioned,
          remainingOrganizerShare: booking.organizerGrossAmount - booking.commissionAmount - alreadyOrganizer,
          providerFee: payment.processingFee,
        });

  const splitLive = isAutomaticSplitLive();
  const allocated = splitLive && Boolean(payment.destinationAccountId);

  await prisma.payment.update({
    where: { id: payment.id },
    data: {
      commissionAmount: split.platformShare,
      organizerShareAmount: split.organizerShare,
      platformShareAmount: split.platformShare,
      applicationFeeAmount: split.platformShare,
      processingFee: split.providerFee,
      splitStatus: allocated ? "ALLOCATED" : splitLive ? "PREPARED" : "NOT_LIVE",
      fundsAllocatedAt: allocated ? new Date() : null,
      payoutNote: allocated
        ? "Organizer share allocated to the connected account. Bank payout follows the provider schedule and is not instant."
        : "No live connected-account transfer was executed.",
    },
  });

  const paidAmount = booking.paidAmount + payment.grossAmount;
  const commissionWithheldAmount = alreadyCommissioned + split.platformShare;
  const organizerAllocatedAmount = alreadyOrganizer + split.organizerShare;
  const providerCostAmount = booking.providerCostAmount + split.providerFee;
  const providerFeeNonRefundableAmount = booking.providerFeeNonRefundableAmount + split.providerFee;
  const organizerNetAmount = Math.max(0, organizerAllocatedAmount - providerCostAmount);

  let paymentStatus: BookingPaymentStatus = booking.paymentStatus;
  let status: BookingStatus = booking.status;

  if (booking.paymentSchedule === "DEPOSIT_BALANCE") {
    if (paidAmount >= booking.customerTotal) {
      paymentStatus = "PAID";
    } else if (paidAmount >= booking.depositAmount) {
      paymentStatus = "BALANCE_DUE";
    } else {
      paymentStatus = "DEPOSIT_DUE";
    }
  } else {
    paymentStatus = paidAmount >= booking.customerTotal ? "PAID" : "UNPAID";
  }

  if (paymentStatus === "PAID" || paymentStatus === "BALANCE_DUE") {
    if (["REQUESTED", "ACCEPTED", "AWAITING_PAYMENT", "HOLD", "PENDING"].includes(status)) {
      status = "CONFIRMED";
    }
  }

  await prisma.booking.update({
    where: { id: booking.id },
    data: {
      paidAmount,
      paymentStatus,
      status,
      commissionWithheldAmount,
      organizerAllocatedAmount,
      providerCostAmount,
      providerFeeNonRefundableAmount,
      organizerNetAmount,
      remainderAmount: Math.max(0, booking.customerTotal - paidAmount + booking.refundedAmount),
      confirmedAt: status === "CONFIRMED" ? booking.confirmedAt ?? new Date() : booking.confirmedAt,
    },
  });

  if (booking.commission) {
    const withheld = commissionWithheldAmount;
    await prisma.commission.update({
      where: { id: booking.commission.id },
      data: {
        withheldAmount: withheld,
        status: withheld >= booking.commission.amount ? "WITHHELD" : booking.commission.status,
      },
    });
  }

  if (status === "CONFIRMED" && paymentStatus === "PAID") {
    const hold = await prisma.inventoryHold.findUnique({ where: { bookingId: booking.id } });
    if (hold && hold.status === "ACTIVE") {
      await prisma.inventoryHold.update({
        where: { id: hold.id },
        data: { status: "CONSUMED", releasedAt: new Date() },
      });
    }
  }

  const guest = await prisma.user.findUnique({ where: { id: booking.guestId } });
  if (guest) {
    await dispatchEmail({
      template: "payment_recorded",
      to: guest.email,
      subject: `Payment recorded · ${booking.publicRef}`,
      entity: "Booking",
      entityId: booking.id,
      idempotencyKey: `payment-recorded-${payment.id}`,
      html: `<p>A payment of ${(payment.grossAmount / 100).toFixed(2)} ${payment.currency} was recorded for booking ${booking.publicRef}.</p>`,
    });
    await notifyUser({
      userId: guest.id,
      type: "payment",
      title: "Payment recorded",
      body: `${booking.publicRef}`,
      href: `/account/bookings/${booking.id}`,
    });
  }
}

export async function applyRefundToBooking(bookingId: string, amount: number, providerFeeRefunded = 0) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { commission: true },
  });
  if (!booking) return;

  const rate = decimalToNumber(booking.commissionRatePercent) ?? 0;
  const reversal = reversePaymentSplit({
    refundGross: amount,
    ratePercent: rate,
    withheldCommission: booking.commissionWithheldAmount,
    allocatedOrganizerShare: booking.organizerAllocatedAmount,
  });

  const refundedAmount = booking.refundedAmount + amount;
  const remainderPaid = booking.paidAmount - refundedAmount;
  const paymentStatus: BookingPaymentStatus =
    remainderPaid <= 0 ? "REFUNDED" : "PARTIALLY_REFUNDED";
  const status: BookingStatus = remainderPaid <= 0 ? "REFUNDED" : booking.status;
  const commissionWithheldAmount = Math.max(0, booking.commissionWithheldAmount - reversal.reversedCommission);
  const organizerAllocatedAmount = Math.max(0, booking.organizerAllocatedAmount - reversal.reversedOrganizerShare);
  const providerFeeNonRefundableAmount = Math.max(
    0,
    booking.providerFeeNonRefundableAmount - providerFeeRefunded,
  );
  const providerCostAmount = providerFeeNonRefundableAmount;
  const organizerNetAmount = Math.max(0, organizerAllocatedAmount - providerCostAmount);

  await prisma.booking.update({
    where: { id: bookingId },
    data: {
      refundedAmount,
      remainderAmount: Math.max(0, booking.customerTotal - remainderPaid),
      paymentStatus,
      status,
      commissionWithheldAmount,
      organizerAllocatedAmount,
      providerFeeNonRefundableAmount,
      providerCostAmount,
      organizerNetAmount,
    },
  });

  if (booking.commission) {
    await prisma.commission.update({
      where: { id: booking.commission.id },
      data: {
        withheldAmount: commissionWithheldAmount,
        status:
          remainderPaid <= 0
            ? "REVERSED"
            : commissionWithheldAmount > 0
              ? "WITHHELD"
              : booking.commission.status,
      },
    });
  }

  const guest = await prisma.user.findUnique({ where: { id: booking.guestId } });
  if (guest) {
    await dispatchEmail({
      template: "refund",
      to: guest.email,
      subject: `Refund recorded · ${booking.publicRef}`,
      entity: "Booking",
      entityId: bookingId,
      idempotencyKey: `refund-${bookingId}-${refundedAmount}`,
      html: `<p>A refund of ${(amount / 100).toFixed(2)} ${booking.currency} was recorded for ${booking.publicRef}.</p><p>Provider processing costs that are not refunded remain visible separately on the booking.</p>`,
    });
  }
}
