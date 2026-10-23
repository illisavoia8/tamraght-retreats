import { redirect } from "next/navigation";
import { Container } from "@/components/ui/container";
import { AdminNav } from "@/components/portal/admin-nav";
import { Button } from "@/components/ui/button";
import { SelectField, TextAreaField } from "@/components/ui/field";
import { Panel, StatusBadge } from "@/components/ui/panel";
import { requireAdmin } from "@/lib/session";
import { prisma } from "@/lib/db";
import { reviewRetreat } from "@/actions/admin";

export default async function AdminRetreatsPage() {
  const session = await requireAdmin();
  if (!session) redirect("/");
  const retreats = await prisma.retreat.findMany({
    include: { organizer: true, listingPublications: { orderBy: { createdAt: "desc" }, take: 1 } },
    orderBy: { updatedAt: "desc" },
  });

  return (
    <Container className="space-y-6 py-12">
      <h1 className="font-display text-4xl text-fuchsia">Retreat moderation</h1>
      <AdminNav current="/admin/retreats" />
      {retreats.map((retreat) => (
        <Panel key={retreat.id} title={retreat.title} tone="lilac">
          <p className="text-sm">
            {retreat.organizer.displayName} · <StatusBadge>{retreat.status}</StatusBadge> · editorial{" "}
            {retreat.editorialApproved ? "approved" : "not approved"} · listed {String(retreat.isListed)} ·
            fee {retreat.listingPublications[0]?.status ?? "none"}
          </p>
          <p className="mt-2 text-sm">{retreat.shortDescription}</p>
          <form action={reviewRetreat.bind(null, retreat.id)} className="mt-4 grid gap-3 md:grid-cols-2">
            <SelectField label="Decision" name="decision">
              <option value="APPROVE">Approve editorially</option>
              <option value="CHANGES">Request changes</option>
              <option value="REJECT">Reject</option>
            </SelectField>
            <TextAreaField label="Note" name="note" />
            <Button type="submit">Record decision</Button>
          </form>
        </Panel>
      ))}
    </Container>
  );
}
