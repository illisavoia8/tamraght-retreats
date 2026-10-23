import { Prisma } from "@prisma/client";
import { getCommercialConfig } from "@/lib/settings";
import { addCents, asCents, parsePercent, roundPercentOf, splitTwoShare, type Cents } from "@/lib/money";
import { paymentCapability } from "@/lib/payments/capability";
import { guestPaymentPublicCopy, organizerCommissionPublicCopy } from "@/lib/payments/copy";
import { DEFAULT_COMMISSION_PERCENT } from "@/lib/payments/types";

export type RateSource = "retreat" | "organizer" | "global" | "unset";

export type QuoteInput = {
  packageAmount: Cents;
  extrasAmount: Cents;
  discountAmount?: Cents;
  taxAmount?: Cents;
  extrasCommissionableAmount?: Cents;
  retreatCommissionPercent?: number | null;
  organizerCommissionPercent?: number | null;
  retreatGuestFeeEnabled?: boolean | null;
  extrasInBase?: boolean;
  discountsInBase?: boolean;
  taxesInBase?: boolean;
};

export type FrozenQuote = {
  packageAmount: Cents;
  extrasAmount: Cents;
  discountAmount: Cents;
  taxAmount: Cents;
  guestFeeAmount: Cents;
  guestFeeRatePercent: number | null;
  guestFeeEnabled: boolean;
  customerTotal: Cents;
  commissionableBase: Cents;
  commissionRatePercent: number | null;
  commissionAmount: Cents;
  organizerShareAmount: Cents;
  commissionSource: RateSource;
  rateDefined: boolean;
  collectionEnabled: boolean;
  providerCostAmount: Cents;
  organizerGrossAmount: Cents;
  organizerNetAmount: Cents;
  remainderAmount: Cents;
  depositAmount: Cents;
  balanceAmount: Cents;
  amountDueNow: Cents;
  platformShareAmount: Cents;
  organizerBalanceAmount: Cents;
  currency: string;
  paymentSchedule: "FULL" | "DEPOSIT_BALANCE";
  collectedBy: "TWO_SHARE";
  whoCollects: string;
  howCommissionRecognized: string;
  whenTransfersHappen: string;
  automaticSplitLive: boolean;
};

/**
 * Rate order for NEW bookings only: retreat override → organizer override →
 * global default (20%). Explicit 15% (or 0%) overrides remain if set.
 * Do not use this to rewrite completed bookings or accepted snapshots.
 */
function resolveRate(
  retreat: number | null | undefined,
  organizer: number | null | undefined,
  global: number | null,
): { rate: number | null; source: RateSource } {
  if (retreat !== null && retreat !== undefined) {
    return { rate: retreat, source: "retreat" };
  }
  if (organizer !== null && organizer !== undefined) {
    return { rate: organizer, source: "organizer" };
  }
  if (global !== null && global !== undefined) {
    return { rate: global, source: "global" };
  }
  return { rate: DEFAULT_COMMISSION_PERCENT, source: "global" };
}

export async function buildQuote(
  input: QuoteInput,
  schedule: {
    kind: "FULL" | "DEPOSIT_BALANCE";
    depositPercent?: number | null;
  } = { kind: "FULL" },
  configOverride?: Awaited<ReturnType<typeof getCommercialConfig>>,
): Promise<FrozenQuote> {
  const config = configOverride ?? (await getCommercialConfig());
  const capability = paymentCapability();
  const packageAmount = asCents(input.packageAmount);
  const extrasAmount = asCents(input.extrasAmount);
  const discountAmount = asCents(input.discountAmount);
  const taxAmount = asCents(input.taxAmount);

  const extrasInBase = input.extrasInBase ?? config.extrasInCommissionableBase;
  const discountsInBase = input.discountsInBase ?? config.discountsInCommissionableBase;
  const taxesInBase = input.taxesInBase ?? config.taxesInCommissionableBase;

  const extrasForBase =
    input.extrasCommissionableAmount !== undefined
      ? asCents(input.extrasCommissionableAmount)
      : extrasInBase
        ? extrasAmount
        : 0;

  let commissionableBase = packageAmount;
  if (extrasInBase) commissionableBase += extrasForBase;
  if (discountsInBase) commissionableBase -= discountAmount;
  if (taxesInBase) commissionableBase += taxAmount;
  commissionableBase = Math.max(0, commissionableBase);

  const globalRate = config.globalCommissionPercent ?? DEFAULT_COMMISSION_PERCENT;
  const { rate, source } = resolveRate(
    input.retreatCommissionPercent,
    input.organizerCommissionPercent,
    globalRate,
  );
  const rateDefined = rate !== null;
  const collectionEnabled = rateDefined;
  const appliedRate = rate ?? DEFAULT_COMMISSION_PERCENT;

  const guestFeeEnabled =
    input.retreatGuestFeeEnabled !== null && input.retreatGuestFeeEnabled !== undefined
      ? input.retreatGuestFeeEnabled
      : config.guestFeeEnabled;
  const guestFeeRate = guestFeeEnabled ? config.guestFeePercent : null;
  const organizerGross = Math.max(0, packageAmount + extrasAmount - discountAmount + taxAmount);
  const guestFeeAmount =
    guestFeeEnabled && guestFeeRate !== null ? roundPercentOf(organizerGross, guestFeeRate) : 0;

  const customerTotal = organizerGross + guestFeeAmount;
  const shares = splitTwoShare(customerTotal, appliedRate);
  const commissionAmount = shares.platformAmount;
  const organizerShareAmount = shares.organizerAmount;
  const providerCostAmount = 0;
  const organizerNet = organizerShareAmount;
  const remainderAmount = 0;

  return {
    packageAmount,
    extrasAmount,
    discountAmount,
    taxAmount,
    guestFeeAmount,
    guestFeeRatePercent: guestFeeRate,
    guestFeeEnabled,
    customerTotal,
    commissionableBase,
    commissionRatePercent: appliedRate,
    commissionAmount,
    organizerShareAmount,
    commissionSource: source,
    rateDefined,
    collectionEnabled,
    providerCostAmount,
    organizerGrossAmount: organizerGross,
    organizerNetAmount: organizerNet,
    remainderAmount,
    depositAmount: 0,
    balanceAmount: organizerShareAmount,
    amountDueNow: commissionAmount,
    platformShareAmount: shares.platformAmount,
    organizerBalanceAmount: shares.organizerAmount,
    currency: config.currency,
    paymentSchedule: schedule.kind,
    collectedBy: "TWO_SHARE",
    whoCollects: guestPaymentPublicCopy(capability),
    howCommissionRecognized: organizerCommissionPublicCopy(capability, appliedRate),
    whenTransfersHappen:
      "After availability is confirmed and the guest accepts the summary, the platform share is paid to the configured company account and the organizer share is paid directly to the organizer. Neither transfer is auto-confirmed.",
    automaticSplitLive: false,
  };
}

export function simulateOrganizerNet(quote: FrozenQuote) {
  return {
    customerPays: quote.customerTotal,
    organizerReceivesGross: quote.organizerShareAmount,
    platformCommission: quote.commissionAmount,
    guestFeeRemitted: quote.guestFeeAmount,
    providerCosts: quote.providerCostAmount,
    organizerNet: quote.organizerNetAmount,
    platformShare: quote.platformShareAmount,
    organizerBalance: quote.organizerBalanceAmount,
    rate: quote.commissionRatePercent,
    source: quote.commissionSource,
    collectionEnabled: quote.collectionEnabled,
    automaticSplitLive: false,
  };
}

export function decimalToNumber(value: Prisma.Decimal | number | null | undefined) {
  if (value === null || value === undefined) return null;
  return parsePercent(typeof value === "number" ? value : value.toString());
}

export { addCents };
