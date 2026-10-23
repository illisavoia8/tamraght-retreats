import { prisma } from "@/lib/db";

export async function canViewPrivateDoc(input: {
  userId: string;
  isAdmin: boolean;
  storageKey: string;
}) {
  if (input.isAdmin) return true;
  if (input.storageKey.startsWith("public-images/")) return true;

  const organizer = await prisma.organizerProfile.findUnique({
    where: { userId: input.userId },
  });

  const bookingDoc = await prisma.bookingDocument.findFirst({
    where: {
      storageKey: input.storageKey,
      booking: {
        OR: [
          { guestId: input.userId },
          organizer ? { organizerId: organizer.id } : undefined,
        ].filter(Boolean) as object[],
      },
    },
  });
  if (bookingDoc) return true;

  if (organizer) {
    const own = await prisma.organizerDocument.findFirst({
      where: { storageKey: input.storageKey, organizerId: organizer.id },
    });
    if (own) return true;
    const retreatDoc = await prisma.retreatDocument.findFirst({
      where: { storageKey: input.storageKey, retreat: { organizerId: organizer.id } },
    });
    if (retreatDoc) return true;
  }

  return false;
}

export async function assertOrganizerOwnsRetreat(userId: string, retreatId: string) {
  const organizer = await prisma.organizerProfile.findUnique({ where: { userId } });
  if (!organizer) throw new Error("Organizer profile required");
  const retreat = await prisma.retreat.findFirst({
    where: { id: retreatId, organizerId: organizer.id },
  });
  if (!retreat) throw new Error("Retreat not found");
  return { organizer, retreat };
}

export async function assertBookingAccess(userId: string, isAdmin: boolean, bookingId: string) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { organizer: true },
  });
  if (!booking) throw new Error("Booking not found");
  if (isAdmin || booking.guestId === userId || booking.organizer.userId === userId) {
    return booking;
  }
  throw new Error("Forbidden");
}
