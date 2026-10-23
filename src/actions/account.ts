"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { sanitizeOptional, sanitizeText } from "@/lib/sanitize";

export async function updateProfile(formData: FormData) {
  const session = await requireSession();
  if (!session) return { error: "Sign in required" };
  await prisma.user.update({
    where: { id: session.user.id },
    data: { name: sanitizeText(String(formData.get("name") || session.user.name), 120) },
  });
  await prisma.guestProfile.upsert({
    where: { userId: session.user.id },
    update: {
      firstName: sanitizeOptional(formData.get("firstName"), 80),
      lastName: sanitizeOptional(formData.get("lastName"), 80),
      phone: sanitizeOptional(formData.get("phone"), 40),
      nationality: sanitizeOptional(formData.get("nationality"), 80),
    },
    create: {
      userId: session.user.id,
      firstName: sanitizeOptional(formData.get("firstName"), 80),
      lastName: sanitizeOptional(formData.get("lastName"), 80),
      phone: sanitizeOptional(formData.get("phone"), 40),
      nationality: sanitizeOptional(formData.get("nationality"), 80),
    },
  });
  revalidatePath("/account");
  return { ok: true };
}

export async function markNotificationsRead() {
  const session = await requireSession();
  if (!session) return { error: "Sign in required" };
  await prisma.notification.updateMany({
    where: { userId: session.user.id, readAt: null },
    data: { readAt: new Date() },
  });
  return { ok: true };
}

export async function sendMessage(formData: FormData) {
  const session = await requireSession();
  if (!session) return { error: "Sign in required" };
  const bookingId = String(formData.get("bookingId") || "");
  const body = sanitizeText(String(formData.get("body") || ""), 4000);
  if (!body) return { error: "Write a message." };
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { organizer: true },
  });
  if (!booking) return { error: "Booking not found" };
  if (booking.guestId !== session.user.id && booking.organizer.userId !== session.user.id && !session.user.isAdmin) {
    return { error: "Forbidden" };
  }
  const conversation = await prisma.conversation.upsert({
    where: { bookingId },
    update: {},
    create: {
      bookingId,
      guestId: booking.guestId,
      organizerId: booking.organizerId,
    },
  });
  await prisma.message.create({
    data: {
      conversationId: conversation.id,
      senderId: session.user.id,
      body,
    },
  });
  revalidatePath(`/account/bookings/${bookingId}`);
  revalidatePath(`/host/bookings/${bookingId}`);
  return { ok: true };
}
