import { redirect } from "next/navigation";
import { Container } from "@/components/ui/container";
import { HostNav } from "@/components/portal/host-nav";
import { Panel, StatusBadge } from "@/components/ui/panel";
import { Button, ButtonLink } from "@/components/ui/button";
import { requireSession } from "@/lib/session";
import { prisma } from "@/lib/db";
import { createRetreatDraft } from "@/actions/organizer";
import { Link } from "@/i18n/navigation";

export default async function HostRetreatsPage() {
  const session = await requireSession();
  if (!session) redirect("/sign-in?next=/host/retreats");
  const organizer = await prisma.organizerProfile.findUnique({
    where: { userId: session.user.id },
    include: {
      retreats: {
        orderBy: { updatedAt: "desc" },
        include: { editions: { orderBy: { startDate: "asc" } } },
      },
    },
  });
  if (!organizer || organizer.status !== "APPROVED") redirect("/host");

  return (
    <Container className="py-12">
      <h1 className="font-display text-4xl text-fuchsia">Listings</h1>
      <p className="mt-2 text-muted">
        Create drafts here. Publish happens only after Tamraght Retreats approves the listing.
      </p>
      <div className="mt-6">
        <HostNav current="/host/retreats" />
      </div>
      <form action={createRetreatDraft} className="mb-6">
        <Button type="submit">New retreat draft</Button>
      </form>
      <div className="space-y-4">
        {organizer.retreats.map((retreat) => (
          <Panel key={retreat.id} title={retreat.title} tone="lilac">
            <p className="text-sm">
              <StatusBadge>{retreat.status}</StatusBadge> · {retreat.isListed ? "listed" : "not listed"} ·{" "}
              {retreat.editions.length} date{retreat.editions.length === 1 ? "" : "s"}
            </p>
            <p className="mt-2 text-sm text-muted">{retreat.shortDescription}</p>
            <div className="mt-4 flex flex-wrap gap-3">
              <ButtonLink href={`/host/retreats/${retreat.id}`}>Edit listing</ButtonLink>
              <ButtonLink href={`/host/retreats/${retreat.id}/preview`} variant="ghost">
                Preview
              </ButtonLink>
              {retreat.status === "PUBLISHED" ? (
                <p className="self-center text-sm text-muted">
                  After publish, dates stay editable here. Story and programme changes go through admin.
                </p>
              ) : null}
              <Link href={`/organizers/${organizer.slug}`} className="self-center text-sm underline">
                Public profile
              </Link>
            </div>
          </Panel>
        ))}
        {organizer.retreats.length === 0 ? (
          <p className="rounded-3xl bg-warm p-6">No retreats yet. Start a draft to open the listing wizard.</p>
        ) : null}
      </div>
    </Container>
  );
}
