import type { OrganizerPayoutProfile } from "@prisma/client";
import { paymentCapability } from "@/lib/payments/capability";

export function isFinanciallyOnboarded(
  payout?: Pick<
    OrganizerPayoutProfile,
    "financialOnboardingCompletedAt" | "chargesEnabled" | "detailsSubmitted" | "connectedAccountId"
  > | null,
) {
  if (!payout) return false;
  return Boolean(
    payout.financialOnboardingCompletedAt &&
      payout.detailsSubmitted &&
      payout.connectedAccountId &&
      payout.chargesEnabled,
  );
}

export function organizerCanReceivePaidBookings(payout?: Parameters<typeof isFinanciallyOnboarded>[0]) {
  const capability = paymentCapability();
  return capability.automaticSplit === "available" && isFinanciallyOnboarded(payout);
}

export function paidBookingBlockReason(payout?: Parameters<typeof isFinanciallyOnboarded>[0]) {
  const capability = paymentCapability();
  if (capability.automaticSplit !== "available") {
    return capability.blocker;
  }
  if (!isFinanciallyOnboarded(payout)) {
    return "The organizer must complete financial onboarding before receiving paid bookings.";
  }
  return null;
}
