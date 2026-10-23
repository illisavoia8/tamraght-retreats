import { env, missingPaymentConfig } from "@/lib/env";

/**
 * Stripe Connect platform countries from
 * https://docs.stripe.com/_endpoint/get-platform-countries
 * retrieved 2026-10-23. Morocco (MA) is not on this list.
 *
 * Kept for unused Connect integration code. The live commercial model is
 * two guest payments (20% company / 80% organizer), not a provider split.
 */
export const STRIPE_PLATFORM_COUNTRIES = [
  "AE", "AR", "AT", "AU", "BE", "BG", "BR", "CA", "CH", "CI", "CR", "CY",
  "CZ", "DE", "DK", "DO", "EE", "ES", "FI", "FR", "GB", "GI", "GR", "GT",
  "HK", "HR", "HU", "ID", "IE", "IN", "IT", "JP", "KR", "LI", "LT", "LU",
  "LV", "MT", "MX", "MY", "NL", "NO", "NZ", "PE", "PH", "PL", "PT", "RO",
  "SE", "SG", "SI", "SK", "SN", "TH", "TT", "US", "UY",
] as const;

export const PLATFORM_COUNTRY = "MA";

export const STRIPE_CONNECT_BLOCKER =
  "Stripe Connect cannot operate an automatic marketplace split for a company domiciled in Morocco: Morocco (MA) is not a Stripe Connect platform country. This integration stays disabled and is not shown.";

export function stripeConnectAvailableForPlatform() {
  return (STRIPE_PLATFORM_COUNTRIES as readonly string[]).includes(PLATFORM_COUNTRY);
}

export function isAutomaticSplitLive() {
  return false;
}

export function paymentCapability() {
  const stripeKeysPresent = Boolean(env.stripeSecretKey);
  const connectSupported = stripeConnectAvailableForPlatform();
  const missing = missingPaymentConfig();

  return {
    model: "two_payments_one_price" as const,
    whoCollectsGuestFunds: "guest_two_transfers" as const,
    commissionCollection: "included_in_guest_platform_share" as const,
    custodyOfRetreatFunds: false,
    escrow: false,
    stripeConnectSupportedForMoroccanPlatform: connectSupported,
    stripeKeysPresent,
    automaticSplit: "unavailable" as const,
    hostedProviderOnboarding: "unavailable" as const,
    cardCapture: "unavailable" as const,
    operationalPath: "enquiry_then_two_share_transfers" as const,
    missingCredentials: missing,
    blocker: STRIPE_CONNECT_BLOCKER,
    notes: [
      "Guests contact us by email to check availability. Email is not a confirmed booking and not a payment.",
      "After availability is confirmed, the guest pays 20% of the total to the Moroccan company account (hold after manual verification) and 80% directly to the organizer, due 30 days before start — or both immediately if confirmation is inside that window.",
      "The 20% is the platform commission. Organizers are not invoiced a second 20%.",
      "Payment-instruction emails stay off until company bank details, organizer agreement, and customer terms are all configured. Bank details are never invented.",
      "Admin verifies the 20% credit manually. A receipt upload does not confirm payment.",
    ],
  };
}

export type PaymentCapability = ReturnType<typeof paymentCapability>;
