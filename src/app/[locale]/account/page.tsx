import { redirect } from "next/navigation";
import { Container } from "@/components/ui/container";
import { PortalNav } from "@/components/portal/nav";
import { Panel, StatusBadge } from "@/components/ui/panel";
import { Field } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { requireSession } from "@/lib/session";
import { prisma } from "@/lib/db";
import { updateProfile } from "@/actions/account";
import { Link } from "@/i18n/navigation";

export default async function AccountPage() {
  const session = await requireSession();
  if (!session) redirect("/sign-in?next=/account");

  const [profile, requests, favorites, notifications] = await Promise.all([
    prisma.guestProfile.findUnique({ where: { userId: session.user.id } }),
    prisma.enquiry.findMany({
      where: { userId: session.user.id },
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
            { href: "/account/requests", label: "Requests" },
            { href: "/account/favorites", label: "Favorites" },
            { href: "/account/messages", label: "Messages" },
          ]}
        />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Panel title="Requests" tone="lilac">
          {requests.length ? (
            <ul className="space-y-3 text-sm">
              {requests.map((request) => (
                <li key={request.id}>
                  <Link href={`/account/requests/${request.id}`} className="underline">
                    {request.publicRef}
                  </Link>{" "}
                  · {request.retreat.title} · <StatusBadge>{request.status}</StatusBadge>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm">No requests yet.</p>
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
