import { redirect } from "next/navigation";
import { Container } from "@/components/ui/container";
import { PortalNav } from "@/components/portal/nav";
import { Panel, StatusBadge } from "@/components/ui/panel";
import { Field } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { requireSession } from "@/lib/session";
import { prisma } from "@/lib/db";
import { updateProfile } from "@/actions/account";
import { formatMoney } from "@/lib/utils";
import { Link } from "@/i18n/navigation";

export default async function AccountPage() {
  const session = await requireSession();
  if (!session) redirect("/sign-in?next=/account");

  const [profile, bookings, favorites, notifications] = await Promise.all([
    prisma.guestProfile.findUnique({ where: { userId: session.user.id } }),
    prisma.booking.findMany({
      where: { guestId: session.user.id },
      include: { retreat: true, edition: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.favorite.findMany({
      where: { userId: session.user.id },
      include: { retreat: true },
    }),
    prisma.notification.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
  ]);

  return (
    <Container className="py-12">
      <h1 className="font-display text-4xl text-fuchsia">Your account</h1>
      <p className="mt-2 text-muted">{session.user.email}</p>
      <div className="mt-6">
        <PortalNav
          items={[
            { href: "/account", label: "Overview", current: true },
            { href: "/account/bookings", label: "Bookings" },
            { href: "/account/messages", label: "Messages" },
          ]}
        />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Panel title="Requests and bookings" tone="lilac">
          {bookings.length ? (
            <ul className="space-y-3 text-sm">
              {bookings.map((booking) => (
                <li key={booking.id}>
                  <Link href={`/account/bookings/${booking.id}`} className="underline">
                    {booking.publicRef}
                  </Link>{" "}
                  · {booking.retreat.title} · <StatusBadge>{booking.status}</StatusBadge> ·{" "}
                  {formatMoney(booking.customerTotal, booking.currency)}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm">No bookings yet.</p>
          )}
        </Panel>
        <Panel title="Favorites">
          {favorites.length ? (
            <ul className="space-y-2 text-sm">
              {favorites.map((item) => (
                <li key={item.id}>
                  <Link href={`/retreats/${item.retreat.slug}`} className="underline">
                    {item.retreat.title}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm">Saved retreats will appear here.</p>
          )}
        </Panel>
        <Panel title="Profile">
          <form action={updateProfile} className="space-y-3">
            <Field label="Name" name="name" defaultValue={session.user.name} />
            <Field label="First name" name="firstName" defaultValue={profile?.firstName ?? ""} />
            <Field label="Last name" name="lastName" defaultValue={profile?.lastName ?? ""} />
            <Field label="Phone" name="phone" defaultValue={profile?.phone ?? ""} />
            <Button type="submit">Save</Button>
          </form>
        </Panel>
        <Panel title="Notifications" tone="aqua">
          <ul className="space-y-2 text-sm">
            {notifications.map((item) => (
              <li key={item.id}>
                {item.title}
                {item.body ? ` — ${item.body}` : ""}
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </Container>
  );
}
