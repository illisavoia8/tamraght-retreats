import { prisma } from "@/lib/db";

async function nextSequence(prefix: string) {
  const year = new Date().getUTCFullYear();
  const row = await prisma.bookingSequence.upsert({
    where: { year },
    update: { last: { increment: 1 } },
    create: { year, last: 1 },
  });
  return `${prefix}-${year}-${String(row.last).padStart(6, "0")}`;
}

export async function nextEnquiryRef() {
  return nextSequence("EN");
}

export async function nextRequestRef() {
  return nextSequence("RQ");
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
