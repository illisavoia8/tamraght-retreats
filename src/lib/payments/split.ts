import { asCents, clampNonNegative, roundPercentOf, type Cents } from "@/lib/money";

export type PaymentSplit = {
  paymentGross: Cents;
  platformShare: Cents;
  organizerShare: Cents;
  providerFee: Cents;
  organizerNet: Cents;
  applicationFee: Cents;
};

/**
 * 20% of THIS payment, never more than the remaining booking commission.
 * Deposit and balance each contribute their own share so commission is not
 * taken twice on the same euros.
 */
export function splitPaymentAmount(input: {
  paymentGross: Cents;
  ratePercent: number;
  remainingCommission: Cents;
  remainingOrganizerShare: Cents;
  providerFee?: Cents;
}): PaymentSplit {
  const paymentGross = Math.max(0, asCents(input.paymentGross));
  const remainingCommission = Math.max(0, asCents(input.remainingCommission));
  const remainingOrganizerShare = Math.max(0, asCents(input.remainingOrganizerShare));
  const providerFee = Math.max(0, asCents(input.providerFee));

  const uncappedPlatform = roundPercentOf(paymentGross, input.ratePercent);
  const platformShare = Math.min(uncappedPlatform, remainingCommission, paymentGross);
  const organizerShare = Math.min(Math.max(0, paymentGross - platformShare), remainingOrganizerShare);
  const organizerNet = clampNonNegative(organizerShare - providerFee);

  return {
    paymentGross,
    platformShare,
    organizerShare,
    providerFee,
    organizerNet,
    applicationFee: platformShare,
  };
}

export function reversePaymentSplit(input: {
  refundGross: Cents;
  ratePercent: number;
  withheldCommission: Cents;
  allocatedOrganizerShare: Cents;
}): {
  refundGross: Cents;
  reversedCommission: Cents;
  reversedOrganizerShare: Cents;
} {
  const refundGross = Math.max(0, asCents(input.refundGross));
  const withheldCommission = Math.max(0, asCents(input.withheldCommission));
  const allocatedOrganizerShare = Math.max(0, asCents(input.allocatedOrganizerShare));

  const reversedCommission = Math.min(roundPercentOf(refundGross, input.ratePercent), withheldCommission);
  const reversedOrganizerShare = Math.min(
    Math.max(0, refundGross - reversedCommission),
    allocatedOrganizerShare,
  );

  return {
    refundGross,
    reversedCommission,
    reversedOrganizerShare,
  };
}
