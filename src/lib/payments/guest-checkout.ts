import { paymentCapability } from "@/lib/payments/capability";

/**
 * Guest card checkout is available only when automatic marketplace split is live.
 * A Moroccan-domiciled platform cannot use Stripe Connect today, so this stays
 * unavailable and never treats a browser success page as capture.
 */
export class GuestCheckoutNotAvailableError extends Error {
  constructor() {
    const capability = paymentCapability();
    super(
      capability.blocker ||
        "Guest card checkout is not available. A compatible marketplace provider and connected organizer accounts are required before paid split can run.",
    );
    this.name = "GuestCheckoutNotAvailableError";
  }
}

export function startGuestCheckout(): never {
  throw new GuestCheckoutNotAvailableError();
}
