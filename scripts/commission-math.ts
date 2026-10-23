import { buildQuote } from "../src/lib/payments/commissions";
import { reversePaymentSplit, splitPaymentAmount } from "../src/lib/payments/split";
import { computeTwoShareSchedule, isConfirmedHold } from "../src/lib/payments/two-share";
import { splitTwoShare } from "../src/lib/money";

const testConfig = {
  globalCommissionPercent: 20,
  currency: "EUR",
  guestFeeEnabled: false,
  guestFeePercent: null as number | null,
  extrasInCommissionableBase: true,
  discountsInCommissionableBase: true,
  taxesInCommissionableBase: false,
  listingFeeAmountCents: null as number | null,
  listingFeeCurrency: "EUR",
  listingPublicationDays: 365,
  listingAutoRenew: false,
  listingFeeIfRejected: "no_refund",
  listingFeeConditions: "",
  guestPaymentCollectedBy: "split_direct",
  paymentModel: "two_payments_one_price",
  customerBookingTerms: "",
  customerTermsConfigured: false,
  platformShareFiscalLabel: "",
  invoicesEnabled: false,
  bank: {
    accountHolder: "",
    iban: "",
    bic: "",
    bankName: "",
    currency: "EUR",
    feesFxRules: "",
    configured: false,
  },
  balanceDueDaysBefore: 30,
};

async function main() {
  const standard = await buildQuote(
    {
      packageAmount: 89000,
      extrasAmount: 3500,
      retreatCommissionPercent: null,
      organizerCommissionPercent: null,
    },
    { kind: "DEPOSIT_BALANCE", depositPercent: 30 },
    testConfig,
  );
  const expectedCommission = Math.round((89000 + 3500) * 0.2);
  if (standard.commissionAmount !== expectedCommission) {
    throw new Error(`Unexpected commission ${standard.commissionAmount}, expected ${expectedCommission}`);
  }
  if (standard.organizerShareAmount !== 89000 + 3500 - expectedCommission) {
    throw new Error(`Unexpected organizer share ${standard.organizerShareAmount}`);
  }
  if (standard.platformShareAmount + standard.organizerBalanceAmount !== standard.customerTotal) {
    throw new Error("20% + 80% must equal the displayed total");
  }
  if (standard.guestFeeAmount !== 0) {
    throw new Error("Guest fee must stay off by default");
  }

  const unusedProviderSplit = splitPaymentAmount({
    paymentGross: 30000,
    ratePercent: 20,
    remainingCommission: expectedCommission,
    remainingOrganizerShare: standard.organizerShareAmount,
  });
  if (unusedProviderSplit.platformShare + unusedProviderSplit.organizerShare !== 30000) {
    throw new Error("Unused provider-split helper must still sum to the payment");
  }

  const explicitZero = await buildQuote(
    {
      packageAmount: 10000,
      extrasAmount: 0,
      retreatCommissionPercent: 0,
    },
    { kind: "FULL" },
    testConfig,
  );
  if (explicitZero.commissionSource !== "retreat" || explicitZero.commissionAmount !== 0) {
    throw new Error("Explicit zero should win over global");
  }

  const organizerOverride = await buildQuote(
    {
      packageAmount: 100000,
      extrasAmount: 0,
      retreatCommissionPercent: null,
      organizerCommissionPercent: 15,
    },
    { kind: "FULL" },
    testConfig,
  );
  if (organizerOverride.commissionSource !== "organizer" || organizerOverride.commissionAmount !== 15000) {
    throw new Error("Explicit organizer 15% override must remain");
  }

  const thousand = await buildQuote(
    { packageAmount: 100000, extrasAmount: 0 },
    { kind: "FULL" },
    testConfig,
  );
  if (thousand.commissionAmount !== 20000 || thousand.organizerShareAmount !== 80000) {
    throw new Error("€1000 booking must split €200 / €800 before fees");
  }

  const refund = reversePaymentSplit({
    refundGross: 10000,
    ratePercent: 20,
    withheldCommission: 20000,
    allocatedOrganizerShare: 80000,
  });
  if (refund.reversedCommission !== 2000 || refund.reversedOrganizerShare !== 8000) {
    throw new Error("Refund must reverse 20% commission coherently");
  }

  const odd = splitTwoShare(101, 20);
  if (odd.platformAmount + odd.organizerAmount !== 101 || odd.platformAmount !== 20) {
    throw new Error("20% then remainder must equal the total");
  }

  const start = new Date("2026-12-01T00:00:00Z");
  const early = computeTwoShareSchedule({
    startDate: start,
    asOf: new Date("2026-10-01T00:00:00Z"),
    windowDays: 30,
  });
  if (early.bothPaymentsDueImmediately) {
    throw new Error("More than 30 days out must not require both payments immediately");
  }
  const late = computeTwoShareSchedule({
    startDate: start,
    asOf: new Date("2026-11-15T00:00:00Z"),
    windowDays: 30,
  });
  if (!late.bothPaymentsDueImmediately) {
    throw new Error("Inside 30 days both payments must be due immediately");
  }
  if (
    isConfirmedHold({
      platformShareStatus: "VERIFIED",
      organizerShareStatus: "NOT_REQUESTED",
      bothPaymentsDueImmediately: true,
    })
  ) {
    throw new Error("Inside the window, 20% alone is not a confirmed hold");
  }
  if (
    !isConfirmedHold({
      platformShareStatus: "VERIFIED",
      organizerShareStatus: "NOT_REQUESTED",
      bothPaymentsDueImmediately: false,
    })
  ) {
    throw new Error("Outside the window, verified 20% holds the reservation");
  }

  console.info("commission math ok", {
    standardCommission: standard.commissionAmount,
    unusedProviderSplit: unusedProviderSplit.platformShare,
    explicitZero: explicitZero.commissionAmount,
    organizerOverride: organizerOverride.commissionAmount,
  });
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
