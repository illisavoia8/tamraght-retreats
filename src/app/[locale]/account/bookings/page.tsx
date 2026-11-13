import { redirect } from "next/navigation";
import { Container } from "@/components/ui/container";
import { PortalNav } from "@/components/portal/nav";
import { requireSession } from "@/lib/session";
import { prisma } from "@/lib/db";
import { Link } from "@/i18n/navigation";
import { StatusBadge } from "@/components/ui/panel";
import { paymentsVisibleToUsers } from "@/lib/mvp";

export default async function AccountBookingsPage() {
  if (!paymentsVisibleToUsers()) redirect("/account/requests");
  const session = await requireSession();
  if (!session) redirect("/sign-in?next=/account/bookings");
  const bookings = await prisma.booking.findMany({
    where: { guestId: session.user.id },
    include: { retreat: true, payments: true },
    orderBy: { createdAt: "desc" },
  });

  return (
    <Container className="py-12">
      <h1 className="font-display text-4xl text-fuchsia">Requests and bookings</h1>
      <div className="mt-6">
        <PortalNav
          items={[
            { href: "/account", label: "Overview" },
            { href: "/account/bookings", label: "Bookings", current: true },
            { href: "/account/messages", label: "Messages" },
          ]}
        />
      </div>
      <div className="overflow-x-auto rounded-3xl bg-card ring-1 ring-line">
        <table className="min-w-full text-sm">
          <thead className="bg-peach text-left">
            <tr>
              <th className="p-3">Reference</th>
              <th className="p-3">Retreat</th>
              <th className="p-3">Booking</th>
              <th className="p-3">Payment</th>
              <th className="p-3">Due</th>
            </tr>
          </thead>
          <tbody>
            {bookings.map((booking) => (
              <tr key={booking.id} className="border-t border-line">
                <td className="p-3">
                  <Link href={`/account/bookings/${booking.id}`} className="text-fuchsia underline">
                    {booking.publicRef}
                  </Link>
                </td>
                <td className="p-3">{booking.retreat.title}</td>
                <td className="p-3">
                  <StatusBadge>{booking.status}</StatusBadge>
                </td>
                <td className="p-3">
                  {booking.paymentStatus}
                  {booking.enquiryLifecycle ? ` · ${booking.enquiryLifecycle}` : ""}
                </td>
                <td className="p-3">
                  {booking.payByAt ? booking.payByAt.toISOString().slice(0, 10) : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Container>
  );
}
