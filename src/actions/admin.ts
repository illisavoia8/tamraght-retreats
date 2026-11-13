"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { writeAudit } from "@/lib/audit";
import { dispatchEmail, resendEmail } from "@/lib/email/dispatch";
import { notifyUser } from "@/lib/notify";
import { publishRetreat, syncListingVisibility } from "@/lib/snapshot";
import { setSetting } from "@/lib/settings";
import { ensureListingPublication, activateListingPeriod } from "@/lib/payments/listing-fees";
import { confirmExternalPayment, failExternalPayment, getPaymentService } from "@/lib/payments/service";
import { env } from "@/lib/env";

async function admin() {
  const session = await requireAdmin();
  if (!session) throw new Error("Admin only");
  return session;
}

export async function reviewApplication(applicationId: string, formData: FormData) {
  const session = await admin();
  const decision = String(formData.get("decision") || "");
  const note = String(formData.get("note") || "");
  const application = await prisma.organizerApplication.findUnique({
    where: { id: applicationId },
    include: { user: true },
  });
  if (!application) return { error: "Application not found" };

  if (decision === "APPROVED") {
    const slugBase = application.organizationName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const organizer = await prisma.organizerProfile.upsert({
      where: { userId: application.userId },
      update: { status: "APPROVED", displayName: application.organizationName },
      create: {
        userId: application.userId,
        slug: `${slugBase}-${application.id.slice(-4)}`,
        displayName: application.organizationName,
        brandName: application.organizationName,
        bio: application.presentation,
        status: "APPROVED",
      },
    });
    await prisma.organizerApplication.update({
      where: { id: applicationId },
      data: {
        status: "APPROVED",
        organizerId: organizer.id,
        adminNote: note,
        reviewedAt: new Date(),
        reviewedById: session.user.id,
      },
    });
    await dispatchEmail({
      template: "application_approved",
      to: application.email,
      subject: "Your organizer application was approved",
      entity: "OrganizerApplication",
      entityId: applicationId,
      idempotencyKey: `app-approved-${applicationId}`,
      actorId: session.user.id,
      html: `<p>You can now create retreat drafts in the organizer portal. Editorial approval of each listing is still required, and a listing fee may apply before the public catalogue shows it.</p><p><a href="${env.siteUrl}/host">Open organizer portal</a></p>`,
    });
  } else if (decision === "NEEDS_INFO") {
    await prisma.organizerApplication.update({
      where: { id: applicationId },
      data: {
        status: "NEEDS_INFO",
        adminNote: note,
        reviewedAt: new Date(),
        reviewedById: session.user.id,
      },
    });
    await dispatchEmail({
      template: "changes_requested",
      to: application.email,
      subject: "More information needed for your organizer application",
      entity: "OrganizerApplication",
      entityId: applicationId,
      idempotencyKey: `app-info-${applicationId}-${Date.now()}`,
      html: `<p>${note || "Please update your application."}</p>`,
    });
  } else {
    await prisma.organizerApplication.update({
      where: { id: applicationId },
      data: {
        status: "REJECTED",
        adminNote: note,
        reviewedAt: new Date(),
        reviewedById: session.user.id,
      },
    });
  }

  await writeAudit({
    actorId: session.user.id,
    action: `application.${decision.toLowerCase()}`,
    entity: "OrganizerApplication",
    entityId: applicationId,
    metadata: { note },
  });
  revalidatePath("/admin");
  return { ok: true };
}

export async function reviewRetreat(retreatId: string, formData: FormData) {
  const session = await admin();
  const decision = String(formData.get("decision") || "");
  const note = String(formData.get("note") || "");
  const retreat = await prisma.retreat.findUnique({
    where: { id: retreatId },
    include: { organizer: { include: { user: true } } },
  });
  if (!retreat) return { error: "Retreat not found" };

  if (decision === "APPROVE") {
    if (retreat.organizer.status !== "APPROVED") {
      return { error: "Approve the organizer before publishing this listing." };
    }
    await publishRetreat(retreatId, session.user.id, true);
    await prisma.retreat.update({
      where: { id: retreatId },
      data: { reviewNotes: note, listingFeeExempt: true },
    });
    await dispatchEmail({
      template: "retreat_approved",
      to: retreat.organizer.user.email,
      subject: `Editorial approval · ${retreat.title}`,
      entity: "Retreat",
      entityId: retreatId,
      idempotencyKey: `retreat-approved-${retreatId}`,
      html: `<p>${retreat.title} received editorial approval and can appear in the catalogue. This is not a payment confirmation. Editorial review is separate from any later payment.</p>`,
    });
  } else if (decision === "CHANGES") {
    await prisma.retreat.update({
      where: { id: retreatId },
      data: {
        status: "CHANGES_REQUESTED",
        reviewNotes: note,
        reviewedAt: new Date(),
        reviewedById: session.user.id,
        isListed: false,
      },
    });
    await dispatchEmail({
      template: "changes_requested",
      to: retreat.organizer.user.email,
      subject: `Changes requested · ${retreat.title}`,
      entity: "Retreat",
      entityId: retreatId,
      idempotencyKey: `retreat-changes-${retreatId}-${Date.now()}`,
      html: `<p>${note || "Please revise this listing and resubmit."}</p>`,
    });
  } else {
    await prisma.retreat.update({
      where: { id: retreatId },
      data: {
        status: "REJECTED",
        reviewNotes: note,
        isListed: false,
        editorialApproved: false,
        reviewedAt: new Date(),
        reviewedById: session.user.id,
      },
    });
  }

  await writeAudit({
    actorId: session.user.id,
    action: `retreat.${decision.toLowerCase()}`,
    entity: "Retreat",
    entityId: retreatId,
    metadata: { note },
  });
  await notifyUser({
    userId: retreat.organizer.userId,
    type: "retreat",
    title: "Listing review update",
    body: retreat.title,
    href: `/host/retreats/${retreatId}`,
  });
  revalidatePath("/admin/retreats");
  return { ok: true };
}

export async function saveFinanceSettings(formData: FormData) {
  const session = await admin();
  const pairs: Array<[string, string]> = [
    ["platform_commission_percentage", String(formData.get("commission") ?? "")],
    ["guest_fee_enabled", formData.get("guestFeeEnabled") === "on" ? "true" : "false"],
    ["guest_fee_percentage", String(formData.get("guestFeePercent") ?? "")],
    ["extras_in_commissionable_base", formData.get("extrasInBase") === "on" ? "true" : "false"],
    ["discounts_in_commissionable_base", formData.get("discountsInBase") === "on" ? "true" : "false"],
    ["taxes_in_commissionable_base", formData.get("taxesInBase") === "on" ? "true" : "false"],
    ["listing_fee_amount_cents", String(formData.get("listingFeeEuros") ? Math.round(Number(formData.get("listingFeeEuros")) * 100) : "")],
    ["listing_publication_days", String(formData.get("publicationDays") || "365")],
    ["listing_auto_renew", "false"],
    ["listing_fee_if_rejected", String(formData.get("rejectedTreatment") || "no_refund")],
    ["listing_fee_conditions", String(formData.get("listingConditions") || "")],
    ["company_bank_account_holder", String(formData.get("bankHolder") || "")],
    ["company_bank_iban", String(formData.get("bankIban") || "")],
    ["company_bank_bic", String(formData.get("bankBic") || "")],
    ["company_bank_name", String(formData.get("bankName") || "")],
    ["company_bank_currency", String(formData.get("bankCurrency") || "EUR")],
    ["company_bank_fees_fx_rules", String(formData.get("bankFeesFx") || "")],
    ["customer_booking_terms", String(formData.get("customerTerms") || "")],
    ["platform_share_fiscal_label", String(formData.get("fiscalLabel") || "")],
    ["balance_due_days_before", String(formData.get("balanceDueDays") || "30")],
    ["invoices_enabled", "false"],
    ["payment_model", "two_payments_one_price"],
  ];
  for (const [key, value] of pairs) {
    await setSetting(key, value);
  }
  const redacted = Object.fromEntries(
    pairs.map(([key, value]) => [
      key,
      key.includes("iban") || key.includes("bic") ? (value ? "[set]" : "[empty]") : value,
    ]),
  );
  await writeAudit({
    actorId: session.user.id,
    action: "settings.finance_updated",
    entity: "PlatformSetting",
    metadata: redacted,
  });
  revalidatePath("/admin/finance");
  return { ok: true };
}

export async function saveOrganizerOverrides(organizerId: string, formData: FormData) {
  const session = await admin();
  const rate = String(formData.get("commissionRate") ?? "").trim();
  await prisma.organizerCommissionOverride.upsert({
    where: { organizerId },
    update: {
      ratePercent: rate === "" ? null : Number(rate),
      reason: String(formData.get("commissionReason") || "") || null,
    },
    create: {
      organizerId,
      ratePercent: rate === "" ? null : Number(rate),
      reason: String(formData.get("commissionReason") || "") || null,
    },
  });
  const fee = String(formData.get("listingFeeEuros") ?? "").trim();
  await prisma.organizerListingFeeOverride.upsert({
    where: { organizerId },
    update: {
      amountCents: fee === "" ? null : Math.round(Number(fee) * 100),
      exempt: formData.get("listingExempt") === "on",
      reason: String(formData.get("listingReason") || "") || null,
    },
    create: {
      organizerId,
      amountCents: fee === "" ? null : Math.round(Number(fee) * 100),
      exempt: formData.get("listingExempt") === "on",
      reason: String(formData.get("listingReason") || "") || null,
    },
  });
  await writeAudit({
    actorId: session.user.id,
    action: "organizer.overrides_updated",
    entity: "OrganizerProfile",
    entityId: organizerId,
  });
  revalidatePath("/admin");
  return { ok: true };
}

export async function confirmPaymentAction(paymentId: string, formData: FormData) {
  const session = await admin();
  if (formData.get("confirm") !== "on") return { error: "Confirm this financial operation." };
  await confirmExternalPayment(paymentId, session.user.id);
  const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (payment?.listingPublicationId) {
    const pub = await prisma.listingPublication.findUnique({ where: { id: payment.listingPublicationId } });
    if (pub) await syncListingVisibility(pub.retreatId);
  }
  revalidatePath("/admin/finance");
  return { ok: true };
}

export async function failPaymentAction(paymentId: string, formData: FormData) {
  const session = await admin();
  await failExternalPayment(paymentId, session.user.id, String(formData.get("reason") || "Marked failed"));
  revalidatePath("/admin/finance");
  return { ok: true };
}

export async function recordRefundAction(bookingId: string, formData: FormData) {
  const session = await admin();
  if (formData.get("confirm") !== "on") return { error: "Confirm this refund." };
  try {
    await getPaymentService().recordRefund({
      bookingId,
      amount: Math.round(Number(formData.get("amount") || 0) * 100),
      currency: String(formData.get("currency") || "EUR"),
      reason: String(formData.get("reason") || ""),
      reference: String(formData.get("reference") || ""),
      recordedBy: { userId: session.user.id, isAdmin: true },
    });
    revalidatePath("/admin/bookings");
    return { ok: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Refund failed" };
  }
}

export async function recordCommissionAction(commissionId: string, formData: FormData) {
  const session = await admin();
  if (formData.get("confirm") !== "on") return { error: "Confirm this remittance." };
  await getPaymentService().markCommissionPaid({
    commissionId,
    amount: Math.round(Number(formData.get("amount") || 0) * 100),
    currency: String(formData.get("currency") || "EUR"),
    reference: String(formData.get("reference") || ""),
    notes: String(formData.get("notes") || ""),
    recordedBy: { userId: session.user.id, isAdmin: true },
  });
  revalidatePath("/admin/finance");
  return { ok: true };
}

export async function moderateReview(reviewId: string, formData: FormData) {
  const session = await admin();
  const decision = String(formData.get("decision") || "");
  await prisma.review.update({
    where: { id: reviewId },
    data: {
      moderationStatus: decision === "APPROVE" ? "APPROVED" : "REJECTED",
      moderationNote: String(formData.get("note") || "") || null,
      moderatedAt: new Date(),
      moderatedById: session.user.id,
      publishedAt: decision === "APPROVE" ? new Date() : null,
    },
  });
  await writeAudit({
    actorId: session.user.id,
    action: `review.${decision.toLowerCase()}`,
    entity: "Review",
    entityId: reviewId,
  });
  revalidatePath("/admin/reviews");
  return { ok: true };
}

export async function resendEmailAction(id: string) {
  const session = await admin();
  await resendEmail(id, session.user.id);
  revalidatePath("/admin");
  return { ok: true };
}

export async function waiveListingFee(publicationId: string, formData: FormData) {
  const session = await admin();
  if (formData.get("confirm") !== "on") return { error: "Confirm this waiver." };
  const row = await prisma.listingPublication.update({
    where: { id: publicationId },
    data: { status: "WAIVED", exemptionReason: String(formData.get("reason") || "Waived") },
  });
  await activateListingPeriod(publicationId);
  await syncListingVisibility(row.retreatId);
  await writeAudit({
    actorId: session.user.id,
    action: "listing_fee.waived",
    entity: "ListingPublication",
    entityId: publicationId,
  });
  return { ok: true };
}

export async function completeBooking(bookingId: string) {
  const session = await admin();
  await prisma.booking.update({
    where: { id: bookingId },
    data: { status: "COMPLETED", completedAt: new Date() },
  });
  const commission = await prisma.commission.findUnique({ where: { bookingId } });
  void commission;
  await writeAudit({
    actorId: session.user.id,
    action: "booking.completed",
    entity: "Booking",
    entityId: bookingId,
  });
  return { ok: true };
}

async function runTwoShare(bookingId: string, work: (actorId: string) => Promise<void>) {
  const session = await admin();
  try {
    await work(session.user.id);
    revalidatePath("/admin/bookings");
    return { ok: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Action failed" };
  }
}

export async function confirmAvailabilityAction(bookingId: string) {
  const { confirmAvailability } = await import("@/lib/bookings/two-share-ops");
  return runTwoShare(bookingId, (actorId) => confirmAvailability(bookingId, actorId));
}

export async function sendBookingSummaryAction(bookingId: string) {
  const { sendBookingSummary } = await import("@/lib/bookings/two-share-ops");
  return runTwoShare(bookingId, (actorId) => sendBookingSummary(bookingId, actorId));
}

export async function recordGuestAcceptedAction(bookingId: string) {
  const { recordGuestAcceptedSummary } = await import("@/lib/bookings/two-share-ops");
  return runTwoShare(bookingId, (actorId) => recordGuestAcceptedSummary(bookingId, actorId));
}

export async function sendPlatformShareInstructionsAction(bookingId: string) {
  const { sendPlatformShareInstructions } = await import("@/lib/bookings/two-share-ops");
  return runTwoShare(bookingId, (actorId) => sendPlatformShareInstructions(bookingId, actorId));
}

export async function verifyPlatformShareAction(bookingId: string, formData: FormData) {
  const { verifyPlatformShare } = await import("@/lib/bookings/two-share-ops");
  return runTwoShare(bookingId, (actorId) =>
    verifyPlatformShare(bookingId, actorId, {
      confirm: formData.get("confirm") === "on",
      reference: String(formData.get("reference") || "") || undefined,
    }),
  );
}

export async function sendOrganizerBalanceInstructionsAction(bookingId: string, formData: FormData) {
  const { sendOrganizerBalanceInstructions } = await import("@/lib/bookings/two-share-ops");
  return runTwoShare(bookingId, (actorId) =>
    sendOrganizerBalanceInstructions(bookingId, actorId, String(formData.get("instructions") || "")),
  );
}

export async function verifyOrganizerShareAction(bookingId: string, formData: FormData) {
  const { verifyOrganizerShare } = await import("@/lib/bookings/two-share-ops");
  return runTwoShare(bookingId, (actorId) =>
    verifyOrganizerShare(bookingId, actorId, {
      confirm: formData.get("confirm") === "on",
      reference: String(formData.get("reference") || "") || undefined,
    }),
  );
}

export async function confirmHeldBookingAction(bookingId: string) {
  const { confirmHeldBooking } = await import("@/lib/bookings/two-share-ops");
  return runTwoShare(bookingId, (actorId) => confirmHeldBooking(bookingId, actorId));
}

export async function recordCancellationSharesAction(bookingId: string, formData: FormData) {
  const { recordCancellationShares } = await import("@/lib/bookings/two-share-ops");
  return runTwoShare(bookingId, (actorId) =>
    recordCancellationShares(bookingId, actorId, String(formData.get("notes") || "")),
  );
}
