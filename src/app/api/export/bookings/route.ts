import { NextResponse } from "next/server";
import { requireAdmin, requireSession } from "@/lib/session";
import { prisma } from "@/lib/db";
import { toCsv } from "@/lib/csv";

export async function GET() {
  const session = await requireSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const admin = await requireAdmin();
  const organizer = await prisma.organizerProfile.findUnique({
    where: { userId: session.user.id },
  });
  if (!admin && !organizer) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const bookings = await prisma.booking.findMany({
    where: admin ? undefined : { organizerId: organizer?.id },
    include: { retreat: true, guest: true },
    orderBy: { createdAt: "desc" },
  });

  const csv = toCsv(
    bookings.map((booking) => ({
      ref: booking.publicRef,
      retreat: booking.retreat.title,
      guest: booking.guest.email,
      status: booking.status,
      paymentStatus: booking.paymentStatus,
      total: booking.customerTotal,
      platform20: booking.platformShareAmount,
      platformStatus: booking.platformShareStatus,
      organizer80: booking.organizerBalanceAmount,
      organizerStatus: booking.organizerShareStatus,
      platformDue: booking.platformShareDueAt?.toISOString() ?? "",
      organizerDue: booking.organizerShareDueAt?.toISOString() ?? "",
      bothDueNow: booking.bothPaymentsDueImmediately,
      paid: booking.paidAmount,
    })),
  );

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": "attachment; filename=bookings.csv",
    },
  });
}
