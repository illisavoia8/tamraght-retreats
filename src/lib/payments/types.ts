/**
 * Two payments, one price: guest pays 20% of the total to the Moroccan company
 * and 80% directly to the organizer. The 20% is the platform commission and
 * is not a surcharge. Automatic provider split and organizer-invoice recovery
 * are not the live model.
 */
export const PAYMENT_MODEL = "two_payments_one_price" as const;
export const DEFAULT_COMMISSION_PERCENT = 20;
export const ORGANIZER_SHARE_PERCENT = 80;

export type PaymentActor = {
  userId: string;
  isAdmin?: boolean;
};

export type RecordExternalPaymentInput = {
  amount: number;
  currency: string;
  reference: string;
  proofStorageKey?: string;
  notes?: string;
  recordedBy: PaymentActor;
  idempotencyKey?: string;
};

export type RecordBookingPaymentInput = RecordExternalPaymentInput & {
  bookingId: string;
  kind: "BOOKING_FULL" | "BOOKING_DEPOSIT" | "BOOKING_BALANCE" | "PLATFORM_SHARE" | "ORGANIZER_SHARE";
};

export type RecordListingFeePaymentInput = RecordExternalPaymentInput & {
  listingPublicationId: string;
};

export type RecordCommissionPaidInput = RecordExternalPaymentInput & {
  commissionId: string;
};

export type RefundInput = {
  bookingId: string;
  amount: number;
  currency: string;
  reason?: string;
  reference?: string;
  recordedBy: PaymentActor;
  paymentId?: string;
  providerFeeRefunded?: number;
};

export type HostedCheckoutResult =
  | { available: false; reason: string }
  | { available: true; url: string; providerRef: string };

export type DestinationSplitInput = {
  amount: number;
  currency: string;
  connectedAccountId: string;
  applicationFeeAmount: number;
  successUrl: string;
  cancelUrl: string;
  metadata: Record<string, string>;
  idempotencyKey?: string;
};

export interface PaymentService {
  capability(): ReturnType<typeof import("./capability").paymentCapability>;
  recordBookingPayment(input: RecordBookingPaymentInput): Promise<{ paymentId: string }>;
  recordListingFeePayment(input: RecordListingFeePaymentInput): Promise<{ paymentId: string }>;
  markCommissionPaid(input: RecordCommissionPaidInput): Promise<void>;
  recordRefund(input: RefundInput): Promise<{ refundId: string }>;
  createHostedCheckout(input: {
    purpose: "listing_fee" | "booking";
    amount: number;
    currency: string;
    successUrl: string;
    cancelUrl: string;
    metadata: Record<string, string>;
    connectedAccountId?: string;
    applicationFeeAmount?: number;
  }): Promise<HostedCheckoutResult>;
  createDestinationSplitCheckout(input: DestinationSplitInput): Promise<HostedCheckoutResult>;
  handleWebhook(rawBody: string, signature: string | null): Promise<{ ok: boolean; duplicate?: boolean }>;
}
