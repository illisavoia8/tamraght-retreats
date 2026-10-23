import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { parsePercent } from "@/lib/money";

export const DEFAULTS: Record<string, string> = {
  platform_commission_percentage: "20",
  default_currency: "EUR",
  booking_mode: "enquiry_email",
  commission_due: "included_in_guest_platform_share",
  commission_collection_method: "guest_pays_platform_share",
  payment_model: "two_payments_one_price",
  guest_payment_collected_by: "split_direct",
  guest_fee_enabled: "false",
  guest_fee_percentage: "",
  extras_in_commissionable_base: "true",
  discounts_in_commissionable_base: "true",
  taxes_in_commissionable_base: "false",
  listing_fee_amount_cents: "",
  listing_fee_currency: "EUR",
  listing_publication_days: "365",
  listing_auto_renew: "false",
  listing_fee_if_rejected: "no_refund",
  listing_fee_conditions:
    "The listing publication fee is charged per listing or renewal. Payment does not grant editorial approval. If the listing is rejected after payment, the fee is not refunded unless an exemption or credit is granted by the platform.",
  hold_minutes_request: "2880",
  hold_minutes_instant: "1440",
  company_bank_account_holder: "",
  company_bank_iban: "",
  company_bank_bic: "",
  company_bank_name: "",
  company_bank_currency: "EUR",
  company_bank_fees_fx_rules: "",
  customer_booking_terms: "",
  platform_share_fiscal_label: "",
  invoices_enabled: "false",
  balance_due_days_before: "30",
};

export async function getSetting(key: string) {
  const row = await prisma.platformSetting.findUnique({ where: { key } });
  return row?.value ?? DEFAULTS[key];
}

export async function setSetting(key: string, value: string) {
  await prisma.platformSetting.upsert({
    where: { key },
    update: { value },
    create: { key, value },
  });
}

export async function getCommissionRatePercent() {
  return parsePercent(await getSetting("platform_commission_percentage")) ?? 20;
}

export type CompanyBankDetails = {
  accountHolder: string;
  iban: string;
  bic: string;
  bankName: string;
  currency: string;
  feesFxRules: string;
  configured: boolean;
};

export async function getCompanyBankDetails(): Promise<CompanyBankDetails> {
  const [holder, iban, bic, bankName, currency, feesFx] = await Promise.all([
    getSetting("company_bank_account_holder"),
    getSetting("company_bank_iban"),
    getSetting("company_bank_bic"),
    getSetting("company_bank_name"),
    getSetting("company_bank_currency"),
    getSetting("company_bank_fees_fx_rules"),
  ]);

  const accountHolder = (holder || env.companyBankAccountHolder || "").trim();
  const resolvedIban = (iban || env.companyBankIban || "").trim();
  const resolvedBic = (bic || env.companyBankBic || "").trim();
  const resolvedBank = (bankName || env.companyBankName || "").trim();
  const resolvedCurrency = (currency || env.companyBankCurrency || "EUR").trim();
  const feesFxRules = (feesFx || "").trim();

  return {
    accountHolder,
    iban: resolvedIban,
    bic: resolvedBic,
    bankName: resolvedBank,
    currency: resolvedCurrency,
    feesFxRules,
    configured: Boolean(accountHolder && resolvedIban && resolvedCurrency && feesFxRules),
  };
}

export async function getCommercialConfig() {
  const [
    commissionRate,
    currency,
    guestFeeEnabled,
    guestFeePercent,
    extrasInBase,
    discountsInBase,
    taxesInBase,
    listingFeeCents,
    listingCurrency,
    publicationDays,
    autoRenew,
    rejectedTreatment,
    listingConditions,
    collectedBy,
    paymentModel,
    customerTerms,
    fiscalLabel,
    invoicesEnabled,
    bank,
    balanceDueDaysBeforeRaw,
  ] = await Promise.all([
    getCommissionRatePercent(),
    getSetting("default_currency"),
    getSetting("guest_fee_enabled"),
    getSetting("guest_fee_percentage"),
    getSetting("extras_in_commissionable_base"),
    getSetting("discounts_in_commissionable_base"),
    getSetting("taxes_in_commissionable_base"),
    getSetting("listing_fee_amount_cents"),
    getSetting("listing_fee_currency"),
    getSetting("listing_publication_days"),
    getSetting("listing_auto_renew"),
    getSetting("listing_fee_if_rejected"),
    getSetting("listing_fee_conditions"),
    getSetting("guest_payment_collected_by"),
    getSetting("payment_model"),
    getSetting("customer_booking_terms"),
    getSetting("platform_share_fiscal_label"),
    getSetting("invoices_enabled"),
    getCompanyBankDetails(),
    getSetting("balance_due_days_before"),
  ]);

  const listingFeeAmount = listingFeeCents ? Number(listingFeeCents) : null;
  const customerBookingTerms = (customerTerms || "").trim();

  return {
    globalCommissionPercent: commissionRate,
    currency: currency || "EUR",
    guestFeeEnabled: guestFeeEnabled === "true",
    guestFeePercent: parsePercent(guestFeePercent),
    extrasInCommissionableBase: extrasInBase !== "false",
    discountsInCommissionableBase: discountsInBase !== "false",
    taxesInCommissionableBase: taxesInBase === "true",
    listingFeeAmountCents:
      listingFeeAmount !== null && Number.isFinite(listingFeeAmount)
        ? Math.trunc(listingFeeAmount)
        : null,
    listingFeeCurrency: listingCurrency || "EUR",
    listingPublicationDays: Number(publicationDays) || 365,
    listingAutoRenew: autoRenew === "true",
    listingFeeIfRejected: rejectedTreatment || "no_refund",
    listingFeeConditions: listingConditions || DEFAULTS.listing_fee_conditions,
    guestPaymentCollectedBy: collectedBy || "split_direct",
    paymentModel: paymentModel || "two_payments_one_price",
    customerBookingTerms,
    customerTermsConfigured: customerBookingTerms.length > 0,
    platformShareFiscalLabel: (fiscalLabel || "").trim(),
    invoicesEnabled: invoicesEnabled === "true",
    bank,
    balanceDueDaysBefore: Math.max(1, Number(balanceDueDaysBeforeRaw) || 30),
  };
}
