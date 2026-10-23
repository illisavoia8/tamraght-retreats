import { splitTwoShare, type Cents } from "@/lib/money";
import { getCommercialConfig, type CompanyBankDetails } from "@/lib/settings";
import { ORGANIZER_COMMERCIAL_AGREEMENT_VERSION } from "@/lib/payments/copy";

export const SHARE_STATUS = {
  NOT_REQUESTED: "NOT_REQUESTED",
  INSTRUCTIONS_SENT: "INSTRUCTIONS_SENT",
  PENDING_VERIFICATION: "PENDING_VERIFICATION",
  VERIFIED: "VERIFIED",
  REFUNDED: "REFUNDED",
} as const;

export const ENQUIRY_LIFECYCLE = {
  ENQUIRY: "ENQUIRY",
  AVAILABILITY_CONFIRMED: "AVAILABILITY_CONFIRMED",
  SUMMARY_SENT: "SUMMARY_SENT",
  GUEST_ACCEPTED: "GUEST_ACCEPTED",
  PLATFORM_INSTRUCTIONS_SENT: "PLATFORM_INSTRUCTIONS_SENT",
  HELD: "HELD",
  PLATFORM_VERIFIED: "PLATFORM_VERIFIED",
  CONFIRMED: "CONFIRMED",
  CANCELLED: "CANCELLED",
} as const;

export type TwoShareSchedule = {
  windowDays: number;
  bothPaymentsDueImmediately: boolean;
  platformShareDueAt: Date;
  organizerShareDueAt: Date;
};

export function twoShareAmounts(totalCents: Cents, ratePercent = 20) {
  return splitTwoShare(totalCents, ratePercent);
}

export function platformPaymentReference(publicRef: string) {
  return `${publicRef}-P20`;
}

export function computeTwoShareSchedule(input: {
  startDate: Date;
  asOf?: Date;
  windowDays?: number;
}): TwoShareSchedule {
  const asOf = input.asOf ?? new Date();
  const windowDays =
    Number.isFinite(input.windowDays) && (input.windowDays ?? 0) > 0
      ? Math.trunc(input.windowDays as number)
      : 30;
  const start = new Date(input.startDate);
  const bothDueNow = start.getTime() - asOf.getTime() <= windowDays * 24 * 60 * 60 * 1000;
  const organizerShareDueAt = bothDueNow
    ? asOf
    : new Date(start.getTime() - windowDays * 24 * 60 * 60 * 1000);
  return {
    windowDays,
    bothPaymentsDueImmediately: bothDueNow,
    platformShareDueAt: asOf,
    organizerShareDueAt,
  };
}

export function isPlatformShareVerified(status: string | null | undefined) {
  return status === SHARE_STATUS.VERIFIED;
}

export function isOrganizerShareVerified(status: string | null | undefined) {
  return status === SHARE_STATUS.VERIFIED;
}

/** Confirmed hold requires verified 20%. Inside the window, both shares must be verified. */
export function isConfirmedHold(input: {
  platformShareStatus?: string | null;
  organizerShareStatus?: string | null;
  bothPaymentsDueImmediately?: boolean | null;
}) {
  if (!isPlatformShareVerified(input.platformShareStatus)) return false;
  if (input.bothPaymentsDueImmediately) {
    return isOrganizerShareVerified(input.organizerShareStatus);
  }
  return true;
}

export function canMarkBookingConfirmed(input: {
  platformShareStatus?: string | null;
  organizerShareStatus?: string | null;
  bothPaymentsDueImmediately?: boolean | null;
}) {
  return isConfirmedHold(input);
}

export async function paymentInstructionGate(input: {
  organizerAgreementAccepted: boolean;
  bank?: CompanyBankDetails;
}) {
  const config = await getCommercialConfig();
  const bank = input.bank ?? config.bank;
  const reasons: string[] = [];
  if (!bank.configured) {
    reasons.push(
      "Company bank details and fee/FX rules are not configured. Payment instructions stay off.",
    );
  }
  if (!input.organizerAgreementAccepted) {
    reasons.push("The organizer has not accepted the current commercial agreement.");
  }
  if (!config.customerTermsConfigured) {
    reasons.push("Customer booking terms are not configured.");
  }
  return {
    enabled: reasons.length === 0,
    reasons,
    bank,
    customerTerms: config.customerBookingTerms,
    fiscalLabel: config.platformShareFiscalLabel || "platform 20% share",
    invoicesEnabled: config.invoicesEnabled,
    agreementVersion: ORGANIZER_COMMERCIAL_AGREEMENT_VERSION,
    windowDays: config.balanceDueDaysBefore,
  };
}

export function organizerAgreementAccepted(profile: {
  commercialAgreementVersion?: string | null;
  commercialAgreementAcceptedAt?: Date | null;
}) {
  return (
    Boolean(profile.commercialAgreementAcceptedAt) &&
    profile.commercialAgreementVersion === ORGANIZER_COMMERCIAL_AGREEMENT_VERSION
  );
}
