import { env } from "@/lib/env";
import { isAutomaticSplitLive, paymentCapability, STRIPE_CONNECT_BLOCKER } from "@/lib/payments/capability";
import type { DestinationSplitInput, HostedCheckoutResult } from "@/lib/payments/types";

/**
 * Prepared Stripe Connect destination + application_fee split.
 *
 * This module never reports a successful live transfer while Morocco is not a
 * Connect platform country, even if API keys are present.
 *
 * Intended charge pattern when a compatible platform country exists:
 * Checkout Session / PaymentIntent with
 *   payment_intent_data.application_fee_amount = 20% of this payment
 *   payment_intent_data.transfer_data.destination = organizer connected account
 * Funds land on the connected account first; bank payout is later.
 */
export function buildDestinationSplitPayload(input: DestinationSplitInput) {
  return {
    mode: "payment" as const,
    success_url: input.successUrl,
    cancel_url: input.cancelUrl,
    metadata: input.metadata,
    payment_intent_data: {
      application_fee_amount: input.applicationFeeAmount,
      transfer_data: {
        destination: input.connectedAccountId,
      },
    },
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: input.currency.toLowerCase(),
          unit_amount: input.amount,
          product_data: {
            name: input.metadata.purpose === "listing_fee" ? "Listing publication" : "Retreat booking",
          },
        },
      },
    ],
  };
}

export async function createDestinationSplitCheckout(
  input: DestinationSplitInput,
): Promise<HostedCheckoutResult> {
  const capability = paymentCapability();
  if (!isAutomaticSplitLive()) {
    return {
      available: false,
      reason: capability.blocker || STRIPE_CONNECT_BLOCKER,
    };
  }
  if (!input.connectedAccountId) {
    return {
      available: false,
      reason: "The organizer must complete financial onboarding before receiving paid bookings.",
    };
  }
  if (!env.stripeSecretKey) {
    return {
      available: false,
      reason: "Marketplace provider keys are not configured.",
    };
  }

  const payload = buildDestinationSplitPayload(input);
  const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.stripeSecretKey}`,
      "Content-Type": "application/x-www-form-urlencoded",
      ...(input.idempotencyKey ? { "Idempotency-Key": input.idempotencyKey } : {}),
    },
    body: encodeStripeForm(payload),
  });

  if (!response.ok) {
    const detail = await response.text();
    return {
      available: false,
      reason: `Provider checkout could not be created (${response.status}). ${detail.slice(0, 280)}`,
    };
  }

  const session = (await response.json()) as { id?: string; url?: string };
  if (!session.url || !session.id) {
    return { available: false, reason: "Provider checkout returned no URL." };
  }
  return { available: true, url: session.url, providerRef: session.id };
}

function encodeStripeForm(value: unknown, prefix?: string, params = new URLSearchParams()) {
  if (value === null || value === undefined) return params.toString();
  if (Array.isArray(value)) {
    value.forEach((item, index) => encodeStripeForm(item, `${prefix}[${index}]`, params));
    return params.toString();
  }
  if (typeof value === "object") {
    for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
      encodeStripeForm(nested, prefix ? `${prefix}[${key}]` : key, params);
    }
    return params.toString();
  }
  if (prefix) params.append(prefix, String(value));
  return params.toString();
}
