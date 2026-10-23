import { prisma } from "@/lib/db";

export async function nextEnquiryRef() {
  const year = new Date().getUTCFullYear();
  const row = await prisma.bookingSequence.upsert({
    where: { year },
    update: { last: { increment: 1 } },
    create: { year, last: 1 },
  });
  return `EN-${year}-${String(row.last).padStart(6, "0")}`;
}

/** Reserved for STEP 2 bookings: TR-YYYY-NNNNNN */
export async function nextBookingRef() {
  const year = new Date().getUTCFullYear();
  const row = await prisma.bookingSequence.upsert({
    where: { year },
    update: { last: { increment: 1 } },
    create: { year, last: 1 },
  });
  return `TR-${year}-${String(row.last).padStart(6, "0")}`;
}
