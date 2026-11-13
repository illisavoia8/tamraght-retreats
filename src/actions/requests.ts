"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdmin, requireSession } from "@/lib/session";
import { submitRetreatRequest, updateRequestStatus } from "@/lib/requests/service";
import { isRequestStatus } from "@/lib/requests/status";
import { sanitizeOptional, sanitizeText } from "@/lib/sanitize";

export async function submitRetreatRequestAction(formData: FormData) {
  const session = await requireSession();
  if (!session) return { error: "Sign in to send a request." };

  try {
    const request = await submitRetreatRequest({
      userId: session.user.id,
      retreatId: String(formData.get("retreatId") || ""),
      editionId: String(formData.get("editionId") || ""),
      guests: Number(formData.get("guests") || 1),
      name: sanitizeText(String(formData.get("name") || session.user.name), 120),
      email: sanitizeText(String(formData.get("email") || session.user.email), 160),
      country: sanitizeText(String(formData.get("country") || ""), 80),
      whatsapp: sanitizeText(String(formData.get("whatsapp") || ""), 40),
      notes: sanitizeOptional(formData.get("notes"), 4000) ?? "",
      termsAccepted: formData.get("terms") === "on",
      animalWelfareAccepted: formData.get("animalWelfare") === "on",
    });
    revalidatePath("/account/requests");
    revalidatePath("/admin/requests");
    revalidatePath("/host/requests");
    return { ok: true, id: request.id, ref: request.publicRef, slug: undefined as string | undefined };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { error: error.issues[0]?.message || "Check the request form." };
    }
    return { error: error instanceof Error ? error.message : "Could not send the request." };
  }
}

export async function adminUpdateRequestAction(requestId: string, formData: FormData) {
  const session = await requireAdmin();
  if (!session) return { error: "Admin only" };
  const status = String(formData.get("status") || "");
  if (!isRequestStatus(status)) return { error: "Choose a valid status." };
  try {
    await updateRequestStatus({
      requestId,
      actorId: session.user.id,
      status,
      adminNotes: sanitizeOptional(formData.get("adminNotes"), 4000),
    });
    revalidatePath("/admin/requests");
    revalidatePath(`/admin/requests/${requestId}`);
    revalidatePath("/account/requests");
    revalidatePath("/host/requests");
    revalidatePath(`/host/requests/${requestId}`);
    return { ok: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Could not update request." };
  }
}

export async function loadOwnRequest(requestId: string, userId: string) {
  return prisma.enquiry.findFirst({
    where: { id: requestId, userId },
    include: { retreat: true, edition: true, organizer: true },
  });
}

export async function organizerReplyRequestAction(requestId: string, formData: FormData) {
  const session = await requireSession();
  if (!session) return { error: "Sign in required" };
  const organizer = await prisma.organizerProfile.findUnique({
    where: { userId: session.user.id },
  });
  if (!organizer || organizer.status !== "APPROVED") return { error: "Forbidden" };
  const request = await prisma.enquiry.findFirst({
    where: { id: requestId, organizerId: organizer.id },
  });
  if (!request) return { error: "Request not found" };
  await prisma.enquiry.update({
    where: { id: requestId },
    data: { organizerReply: sanitizeOptional(formData.get("organizerReply"), 4000) },
  });
  revalidatePath("/host/requests");
  revalidatePath(`/host/requests/${requestId}`);
  revalidatePath(`/admin/requests/${requestId}`);
  return { ok: true };
}
