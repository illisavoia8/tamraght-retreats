import { paymentCapability, type PaymentCapability } from "@/lib/payments/capability";

export const GUEST_TWO_SHARE_COPY =
  "Once availability is confirmed, you’ll receive instructions to pay 20% of the total retreat price to Tamraght Retreats — that payment holds your reservation only after we verify the credit. The remaining 80% is paid directly to the organizer and is due 30 days before the retreat starts. If you book within 30 days of the start date, both amounts are due immediately. Both payments are included in the displayed total price.";

export const GUEST_CONTACT_TO_BOOK_COPY =
  "Contact us by email to check availability and book. Availability and the booking must be confirmed before any payment is requested. Sending an email is not a confirmed hold and not a payment.";

export const ORGANIZER_TWO_SHARE_COPY =
  "A 20% commission applies to bookings made through Tamraght Retreats. Guests pay 20% of the total to Tamraght Retreats to hold the reservation (after we verify that credit) and the remaining 80% directly to you, due 30 days before the start date — or both amounts immediately if confirmation is within 30 days of the start. Both amounts are included in the displayed price. The 20% paid to the platform is the commission — we do not invoice you a second 20%.";

export const ORGANIZER_COMMERCIAL_AGREEMENT_VERSION = "2026-10-23-two-share-v1";

export const ORGANIZER_COMMERCIAL_AGREEMENT_TEXT =
  "I agree that for bookings made through Tamraght Retreats: the guest pays 20% of the agreed total retreat price to Tamraght Retreats and the remaining 80% directly to me; the 20% is part of the retreat price, not a surcharge, and is the platform commission; the verified 20% holds the reservation; I only ask the guest for the 80% balance, due 30 days before the start date, or immediately together with the 20% if confirmation is within 30 days of the start; deadlines, confirmation, and cancellations follow the conditions agreed for that booking. Tamraght Retreats does not invoice me a second 20%.";

export const PAYMENT_TIMING_COPY =
  "The 20% paid to Tamraght Retreats holds the reservation only after manual verification of the credit. The 80% organizer balance is due 30 days before the retreat starts. If the request or confirmation is within 30 days of the start date, both payments are due immediately. Email or a receipt upload does not confirm a payment.";

/** Kept for unused PaymentService / Connect code. Not shown in live UI. */
export const LIVE_ORGANIZER_COMMISSION_SENTENCE =
  "We charge a 20% commission on bookings, automatically deducted when the guest pays. The remaining amount is allocated to your connected payment account, subject to payment processing fees and the provider’s payout schedule.";

export const FINANCIAL_ONBOARDING_REQUIRED =
  "Financial provider onboarding is not part of the live booking path.";

export const ALLOCATED_VS_PAYOUT =
  "The live path does not allocate funds through a payment provider. The guest pays the platform share and the organizer share as two separate transfers.";

export { STRIPE_CONNECT_BLOCKER } from "@/lib/payments/capability";

export function guestPaymentTimingCopy(windowDays = 30) {
  return `Once availability is confirmed, you’ll receive instructions to pay 20% of the total retreat price to Tamraght Retreats — that payment holds your reservation only after we verify the credit. The remaining 80% is paid directly to the organizer and is due ${windowDays} days before the retreat starts. If you book within ${windowDays} days of the start date, both amounts are due immediately. Both payments are included in the displayed total price.`;
}

export function organizerCommissionPublicCopy(
  _capability: PaymentCapability = paymentCapability(),
  _ratePercent: number | null = 20,
  windowDays = 30,
) {
  return `A 20% commission applies to bookings made through Tamraght Retreats. Guests pay 20% of the total to Tamraght Retreats to hold the reservation (after we verify that credit) and the remaining 80% directly to you, due ${windowDays} days before the start date — or both amounts immediately if confirmation is within ${windowDays} days of the start. Both amounts are included in the displayed price. The 20% paid to the platform is the commission — we do not invoice you a second 20%.`;
}

export function guestPaymentPublicCopy(
  _capability: PaymentCapability = paymentCapability(),
  windowDays = 30,
) {
  return guestPaymentTimingCopy(windowDays);
}

export function overrideHandlingCopy() {
  return "Rate order for new bookings: retreat override, then organizer override, then the global default (20%). Explicit overrides stay in force until changed. Completed bookings and already-accepted financial snapshots are not rewritten.";
}
