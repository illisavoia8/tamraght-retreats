import { redirect } from "next/navigation";
import { Container } from "@/components/ui/container";
import { PortalNav } from "@/components/portal/nav";
import { StatusBadge } from "@/components/ui/panel";
import { requireSession } from "@/lib/session";
import { prisma } from "@/lib/db";
import { Link } from "@/i18n/navigation";
import { expireHolds } from "@/lib/bookings/inventory";

export default async function HostBookingsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string }>;
}) {
  const session = await requireSession();
  if (!session) redirect("/sign-in");
  const { paymentsVisibleToUsers } = await import("@/lib/mvp");
  if (!paymentsVisibleToUsers()) redirect("/host/requests");
  await expireHolds();
  const organizer = await prisma.organizerProfile.findUnique({ where: { userId: session.user.id } });
  if (!organizer) redirect("/host");
  const { status, q } = await searchParams;
  const bookings = await prisma.booking.findMany({
    where: {
      organizerId: organizer.id,
      status: status ? (status as never) : undefined,
      OR: q
        ? [
            { publicRef: { contains: q, mode: "insensitive" } },
            { guest: { email: { contains: q, mode: "insensitive" } } },
          ]
        : undefined,
    },
    include: { retreat: true, guest: true, edition: true },
    orderBy: { createdAt: "desc" },
  });

  return (
    <Container className="py-12">
      <h1 className="font-display text-4xl text-fuchsia">Requests and bookings</h1>
      <div className="mt-6">
        <PortalNav
          items={[
            { href: "/host", label: "Overview" },
            { href: "/host/bookings", label: "Bookings", current: true },
            { href: "/host/finance", label: "Finance" },
          ]}
        />
      </div>
      <form className="mb-6 flex flex-wrap gap-3">
        <input name="q" defaultValue={q} placeholder="Search ref or email" className="min-h-12 rounded-2xl bg-card px-4 ring-1 ring-line" />
        <select name="status" defaultValue={status} className="min-h-12 rounded-2xl bg-card px-4">
          <option value="">All</option>
          <option value="REQUESTED">Requested</option>
          <option value="ACCEPTED">Accepted</option>
          <option value="AWAITING_PAYMENT">Awaiting payment</option>
          <option value="CONFIRMED">Confirmed</option>
        </select>
        <button className="rounded-full bg-fuchsia-deep px-5 text-white">Filter</button>
      </form>
      <div className="overflow-x-auto rounded-3xl bg-card ring-1 ring-line">
        <table className="min-w-full text-sm">
          <thead className="bg-peach text-left">
            <tr>
              <th className="p-3">Ref</th>
              <th className="p-3">Guest</th>
              <th className="p-3">Retreat</th>
              <th className="p-3">Status</th>
              <th className="p-3">Payment</th>
            </tr>
          </thead>
          <tbody>
            {bookings.map((booking) => (
              <tr key={booking.id} className="border-t border-line">
                <td className="p-3">
                  <Link href={`/host/bookings/${booking.id}`} className="underline">
                    {booking.publicRef}
                  </Link>
                </td>
                <td className="p-3">{booking.guest.email}</td>
                <td className="p-3">{booking.retreat.title}</td>
                <td className="p-3">
                  <StatusBadge>{booking.status}</StatusBadge>
                </td>
                <td className="p-3">{booking.paymentStatus}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Container>
  );
}
