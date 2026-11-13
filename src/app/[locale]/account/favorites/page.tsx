import { redirect } from "next/navigation";
import { Container } from "@/components/ui/container";
import { PortalNav } from "@/components/portal/nav";
import { requireSession } from "@/lib/session";
import { prisma } from "@/lib/db";
import { Link } from "@/i18n/navigation";

export default async function AccountFavoritesPage() {
  const session = await requireSession();
  if (!session) redirect("/sign-in?next=/account/favorites");
  const favorites = await prisma.favorite.findMany({
    where: { userId: session.user.id },
    include: { retreat: true },
    orderBy: { createdAt: "desc" },
  });

  return (
    <Container className="py-12">
      <h1 className="font-display text-4xl text-fuchsia">Favorites</h1>
      <div className="mt-6">
        <PortalNav
          items={[
            { href: "/account", label: "Overview" },
            { href: "/account/requests", label: "Requests" },
            { href: "/account/favorites", label: "Favorites", current: true },
            { href: "/account/messages", label: "Messages" },
          ]}
        />
      </div>
      {favorites.length ? (
        <ul className="space-y-3">
          {favorites.map((item) => (
            <li key={item.id} className="rounded-3xl bg-card p-5 ring-1 ring-line">
              <Link href={`/retreats/${item.retreat.slug}`} className="font-display text-xl text-fuchsia underline">
                {item.retreat.title}
              </Link>
              <p className="mt-2 text-sm text-muted">{item.retreat.shortDescription}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-3xl bg-warm p-6">Saved retreats will appear here.</p>
      )}
    </Container>
  );
}
