import { redirect } from "next/navigation";
import { Container } from "@/components/ui/container";
import { PortalNav } from "@/components/portal/nav";
import { Panel, StatusBadge } from "@/components/ui/panel";
import { Button, ButtonLink } from "@/components/ui/button";
import { requireSession } from "@/lib/session";
import { prisma } from "@/lib/db";
import { createRetreatDraft } from "@/actions/organizer";
import { formatMoney } from "@/lib/utils";
import { Link } from "@/i18n/navigation";

export default async function HostPage() {
  const session = await requireSession();
  if (!session) redirect("/sign-in?next=/host");
  const organizer = await prisma.organizerProfile.findUnique({
    where: { userId: session.user.id },
    include: {
      retreats: { orderBy: { updatedAt: "desc" } },
      bookings: { include: { retreat: true }, orderBy: { createdAt: "desc" }, take: 8 },
      commissions: true,
      listingPublications: true,
    },
  });
  const application = await prisma.organizerApplication.findUnique({
    where: { userId: session.user.id },
  });

  if (!organizer || organizer.status !== "APPROVED") {
    return (
      <Container className="max-w-2xl py-14">
        <h1 className="font-display text-4xl text-fuchsia">Organizer portal</h1>
        <p className="mt-4 text-muted">
          {application
            ? `Application status: ${application.status}. You will get access after editorial approval.`
            : "Apply to become an organizer first."}
        </p>
        <div className="mt-6">
          <ButtonLink href="/become-an-organizer">Become an organizer</ButtonLink>
        </div>
      </Container>
    );
  }

  const due = organizer.commissions.filter((row) =>
    ["WITHHELD", "PROJECTED", "DUE", "INVOICED", "OVERDUE"].includes(row.status),
  );

  return (
    <Container className="py-12">
      <h1 className="font-display text-4xl text-fuchsia">{organizer.displayName}</h1>
      <p className="mt-2 text-muted">You only see your own retreats, guests and statements.</p>
      <div className="mt-6">
        <PortalNav
          items={[
            { href: "/host", label: "Overview", current: true },
            { href: "/host/bookings", label: "Bookings" },
            { href: "/host/finance", label: "Finance" },
          ]}
        />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Panel title="Retreats" tone="lilac">
          <form action={createRetreatDraft}>
            <Button type="submit">New retreat draft</Button>
          </form>
          <ul className="mt-4 space-y-2 text-sm">
            {organizer.retreats.map((retreat) => (
              <li key={retreat.id}>
                <Link href={`/host/retreats/${retreat.id}`} className="underline">
                  {retreat.title}
                </Link>{" "}
                <StatusBadge>{retreat.status}</StatusBadge>{" "}
                {retreat.isListed ? "listed" : "not listed"}
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Requests and bookings">
          <ul className="space-y-2 text-sm">
            {organizer.bookings.map((booking) => (
              <li key={booking.id}>
                <Link href={`/host/bookings/${booking.id}`} className="underline">
                  {booking.publicRef}
                </Link>{" "}
                · {booking.status} · {formatMoney(booking.customerTotal, booking.currency)}
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Commission" tone="aqua">
          {due.length ? (
            due.map((row) => (
              <p key={row.id} className="text-sm">
                {formatMoney(row.amount, row.currency)} · {row.status}
              </p>
            ))
          ) : (
            <p className="text-sm">
              Guests pay 20% to Tamraght Retreats to hold the reservation after verification, and 80%
              directly to you. We do not invoice a second 20%.
            </p>
          )}
        </Panel>
        <Panel title="Listing fees">
          {organizer.listingPublications.map((row) => (
            <p key={row.id} className="text-sm">
              {row.status} · {formatMoney(row.amountCents, row.currency)} · {row.publicationDays} days
            </p>
          ))}
        </Panel>
      </div>
    </Container>
  );
}
