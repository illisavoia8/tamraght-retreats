"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireAdmin, requireSession } from "@/lib/session";
import {
  acceptRequest,
  cancelBooking,
  createBooking,
  declineRequest,
  recordEnquiry,
} from "@/lib/bookings/service";
import { getPaymentService } from "@/lib/payments/service";
import { saveUpload } from "@/lib/uploads";
import { sanitizeText } from "@/lib/sanitize";
import { expireHolds } from "@/lib/bookings/inventory";

export async function recordEnquiryAction(formData: FormData) {
  const session = await requireSession();
  try {
    const result = await recordEnquiry({
      userId: session?.user.id,
      name: String(formData.get("leadName") || session?.user.name || ""),
      email: String(formData.get("leadEmail") || session?.user.email || ""),
      phone: String(formData.get("leadPhone") || "") || undefined,
      retreatId: String(formData.get("retreatId") || ""),
      editionId: String(formData.get("editionId") || "") || undefined,
      pricingOptionId: String(formData.get("pricingOptionId") || "") || undefined,
      guests: Number(formData.get("guestCount") || 1),
      message: String(formData.get("requestMessage") || "") || undefined,
    });
    revalidatePath("/admin/bookings");
    return { ok: true, ref: result.enquiry.publicRef, mailto: result.mailto };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Enquiry failed" };
  }
}

export async function placeBooking(formData: FormData) {
  const session = await requireSession();
  if (!session) return { error: "Sign in to book." };

  try {
    const extraIds = formData.getAll("extraId").map(String);
    const guestCount = Number(formData.get("guestCount") || 1);
    const companions = [];
    for (let i = 2; i <= guestCount; i += 1) {
      companions.push({
        fullName: String(formData.get(`guestName_${i}`) || ""),
        email: String(formData.get(`guestEmail_${i}`) || "") || undefined,
        dietary: String(formData.get(`guestDietary_${i}`) || "") || undefined,
      });
    }
    const booking = await createBooking({
      guestId: session.user.id,
      retreatId: String(formData.get("retreatId") || ""),
      editionId: String(formData.get("editionId") || ""),
      pricingOptionId: String(formData.get("pricingOptionId") || ""),
      roomId: String(formData.get("roomId") || "") || null,
      guestCount,
      extraIds,
      leadName: String(formData.get("leadName") || session.user.name),
      leadEmail: String(formData.get("leadEmail") || session.user.email),
      leadPhone: String(formData.get("leadPhone") || "") || undefined,
      dietary: String(formData.get("dietary") || "") || undefined,
      requestMessage: String(formData.get("requestMessage") || "") || undefined,
      termsAccepted: formData.get("terms") === "on",
      guests: companions,
    });
    revalidatePath("/account/bookings");
    revalidatePath("/host/bookings");
    revalidatePath("/admin/bookings");
    revalidatePath(`/retreats`);
    return { ok: true, id: booking.id, ref: booking.publicRef };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Booking failed" };
  }
}

export async function guestAcceptSummary(bookingId: string) {
  const session = await requireSession();
  if (!session) return { error: "Sign in required" };
  const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
  if (!booking || booking.guestId !== session.user.id) return { error: "Forbidden" };
  try {
    const { recordGuestAcceptedSummary } = await import("@/lib/bookings/two-share-ops");
    await recordGuestAcceptedSummary(bookingId, session.user.id);
    revalidatePath(`/account/bookings/${bookingId}`);
    revalidatePath(`/host/bookings/${bookingId}`);
    revalidatePath("/admin/bookings");
    return { ok: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Could not accept summary" };
  }
}

export async function guestCancelRequest(bookingId: string, formData: FormData) {
  const session = await requireSession();
  if (!session) return { error: "Sign in required" };
  const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
  if (!booking || booking.guestId !== session.user.id) return { error: "Forbidden" };
  if (!["REQUESTED", "ACCEPTED", "AWAITING_PAYMENT", "HOLD"].includes(booking.status)) {
    return { error: "This booking can no longer be cancelled from the guest area." };
  }
  try {
    await cancelBooking(bookingId, session.user.id, String(formData.get("reason") || "Guest cancellation request"));
    revalidatePath(`/account/bookings/${bookingId}`);
    revalidatePath("/host/bookings");
    revalidatePath("/admin/bookings");
    return { ok: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Could not cancel" };
  }
}

export async function organizerAccept(bookingId: string) {
  const session = await requireSession();
  if (!session) return { error: "Sign in required" };
  try {
    await acceptRequest(bookingId, session.user.id);
    revalidatePath(`/host/bookings/${bookingId}`);
    return { ok: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Could not accept" };
  }
}

export async function organizerDecline(bookingId: string, formData: FormData) {
  const session = await requireSession();
  if (!session) return { error: "Sign in required" };
  try {
    await declineRequest(bookingId, session.user.id, String(formData.get("reason") || ""));
    revalidatePath("/host/bookings");
    return { ok: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Could not decline" };
  }
}

export async function reportExternalPayment(bookingId: string, formData: FormData) {
  const session = await requireSession();
  if (!session) return { error: "Sign in required" };
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { organizer: true },
  });
  if (!booking) return { error: "Booking not found" };
  const allowed =
    session.user.isAdmin ||
    booking.guestId === session.user.id ||
    booking.organizer.userId === session.user.id;
  if (!allowed) return { error: "Forbidden" };

  const proof = formData.get("proof");
  let proofStorageKey: string | undefined;
  if (proof instanceof File && proof.size > 0) {
    const stored = await saveUpload(proof, "private-docs");
    proofStorageKey = stored.storageKey;
  }

  try {
    const service = getPaymentService();
    await service.recordBookingPayment({
      bookingId,
      kind: (String(formData.get("kind") || "BOOKING_FULL") as
        | "BOOKING_FULL"
        | "BOOKING_DEPOSIT"
        | "BOOKING_BALANCE"),
      amount: Math.round(Number(formData.get("amount") || 0) * 100),
      currency: booking.currency,
      reference: String(formData.get("reference") || ""),
      proofStorageKey,
      notes: String(formData.get("notes") || ""),
      recordedBy: { userId: session.user.id, isAdmin: session.user.isAdmin },
    });
    revalidatePath(`/account/bookings/${bookingId}`);
    revalidatePath(`/host/bookings/${bookingId}`);
    return { ok: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Could not record payment" };
  }
}

export async function adminCancelBooking(bookingId: string, formData: FormData) {
  const admin = await requireAdmin();
  if (!admin) return { error: "Admin only" };
  if (formData.get("confirm") !== "on") return { error: "Confirm this cancellation." };
  try {
    await cancelBooking(bookingId, admin.user.id, String(formData.get("reason") || ""));
    revalidatePath("/admin/bookings");
    return { ok: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Cancel failed" };
  }
}

export async function reportListingFee(publicationId: string, formData: FormData) {
  const session = await requireSession();
  if (!session) return { error: "Sign in required" };
  const row = await prisma.listingPublication.findUnique({
    where: { id: publicationId },
    include: { organizer: true },
  });
  if (!row) return { error: "Listing fee not found" };
  if (!session.user.isAdmin && row.organizer.userId !== session.user.id) {
    return { error: "Forbidden" };
  }
  try {
    await getPaymentService().recordListingFeePayment({
      listingPublicationId: publicationId,
      amount: Math.round(Number(formData.get("amount") || 0) * 100) || row.amountCents,
      currency: row.currency,
      reference: String(formData.get("reference") || ""),
      notes: String(formData.get("notes") || ""),
      recordedBy: { userId: session.user.id, isAdmin: session.user.isAdmin },
    });
    revalidatePath("/host/finance");
    revalidatePath("/admin/finance");
    return { ok: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Could not record listing fee" };
  }
}

export async function runHoldExpiry() {
  return expireHolds();
}

export async function toggleFavorite(retreatId: string) {
  const session = await requireSession();
  if (!session) return { error: "Sign in required" };
  const existing = await prisma.favorite.findUnique({
    where: { userId_retreatId: { userId: session.user.id, retreatId } },
  });
  if (existing) {
    await prisma.favorite.delete({ where: { id: existing.id } });
  } else {
    await prisma.favorite.create({ data: { userId: session.user.id, retreatId } });
  }
  revalidatePath("/account");
  revalidatePath("/");
  return { ok: true };
}

export async function submitReview(bookingId: string, formData: FormData) {
  const session = await requireSession();
  if (!session) return { error: "Sign in required" };
  const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
  if (!booking || booking.guestId !== session.user.id) return { error: "Forbidden" };
  if (booking.status !== "COMPLETED") return { error: "Reviews are only open after a completed stay." };
  const existing = await prisma.review.findUnique({ where: { bookingId } });
  if (existing) return { error: "A review already exists for this booking." };
  const overall = Number(formData.get("overall") || 0);
  if (overall < 1 || overall > 5) return { error: "Choose a rating from 1 to 5." };
  await prisma.review.create({
    data: {
      bookingId,
      retreatId: booking.retreatId,
      guestId: session.user.id,
      overall,
      organization: Number(formData.get("organization") || 0) || null,
      accommodation: Number(formData.get("accommodation") || 0) || null,
      activities: Number(formData.get("activities") || 0) || null,
      value: Number(formData.get("value") || 0) || null,
      body: sanitizeText(String(formData.get("body") || ""), 2000) || null,
      moderationStatus: "PENDING",
    },
  });
  revalidatePath(`/account/bookings/${bookingId}`);
  return { ok: true };
}
