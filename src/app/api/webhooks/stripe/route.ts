import { NextResponse } from "next/server";
import { ingestStripeWebhook } from "@/lib/payments/stripe-adapter";

export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("stripe-signature");
  const result = await ingestStripeWebhook(rawBody, signature);
  if (!result.ok) {
    return NextResponse.json({ error: result.reason ?? "rejected" }, { status: 400 });
  }
  return NextResponse.json({ received: true, duplicate: result.duplicate ?? false });
}
