import { redirect } from "next/navigation";
import { Container } from "@/components/ui/container";
import { AdminNav } from "@/components/portal/admin-nav";
import { Button, ButtonLink } from "@/components/ui/button";
import { SelectField, TextAreaField } from "@/components/ui/field";
import { Panel, StatusBadge } from "@/components/ui/panel";
import { requireAdmin } from "@/lib/session";
import { prisma } from "@/lib/db";
import { adminModerateRetreat } from "@/actions/mvp-admin";
import { Link } from "@/i18n/navigation";

export default async function AdminRetreatsPage() {
  const session = await requireAdmin();
  if (!session) redirect("/");
  const retreats = await prisma.retreat.findMany({
    include: { organizer: true, categories: true, editions: { orderBy: { startDate: "asc" } } },
    orderBy: { updatedAt: "desc" },
  });

  return (
    <Container className="space-y-6 py-12">
      <h1 className="font-display text-4xl text-fuchsia">Retreat listings</h1>
      <AdminNav current="/admin/retreats" />
      <ButtonLink href="/admin/retreats/new">Create retreat</ButtonLink>
      {retreats.map((retreat) => (
        <Panel key={retreat.id} title={retreat.title} tone="lilac">
          <p className="text-sm">
            {retreat.organizer.displayName} · <StatusBadge>{retreat.status}</StatusBadge> · listed{" "}
            {String(retreat.isListed)} · welfare {retreat.animalWelfareStatus}
            {retreat.categories.length
              ? ` · ${retreat.categories.map((category) => category.name).join(", ")}`
              : ""}
          </p>
          <p className="mt-2 text-sm">{retreat.shortDescription}</p>
          <p className="mt-2 text-sm">
            Dates:{" "}
            {retreat.editions
              .map(
                (edition) =>
                  `${edition.startDate.toISOString().slice(0, 10)} (${edition.availability}, ${edition.remainingSpots} places)`,
              )
              .join(" · ") || "none"}
          </p>
          <Link href={`/admin/retreats/${retreat.id}`} className="mt-3 inline-block text-sm underline">
            Edit listing, dates and welfare
          </Link>
          <form action={adminModerateRetreat.bind(null, retreat.id)} className="mt-4 grid gap-3 md:grid-cols-2">
            <SelectField label="Decision" name="decision">
              <option value="APPROVE">Approve and publish</option>
              <option value="PENDING">Pending review</option>
              <option value="REJECT">Reject</option>
              <option value="SUSPEND">Suspend</option>
              <option value="ARCHIVE">Archive</option>
            </SelectField>
            <TextAreaField label="Note" name="note" defaultValue={retreat.reviewNotes ?? ""} />
            <Button type="submit">Record decision</Button>
          </form>
        </Panel>
      ))}
    </Container>
  );
}
