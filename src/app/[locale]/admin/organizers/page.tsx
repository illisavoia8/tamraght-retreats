import { redirect } from "next/navigation";
import { Container } from "@/components/ui/container";
import { AdminNav } from "@/components/portal/admin-nav";
import { Button } from "@/components/ui/button";
import { Field, TextAreaField, SelectField } from "@/components/ui/field";
import { Panel } from "@/components/ui/panel";
import { requireAdmin } from "@/lib/session";
import { prisma } from "@/lib/db";
import { reviewApplication, saveOrganizerOverrides } from "@/actions/admin";

export default async function AdminOrganizersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const session = await requireAdmin();
  if (!session) redirect("/");
  const { q } = await searchParams;
  const applications = await prisma.organizerApplication.findMany({
    where: q
      ? { OR: [{ organizationName: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }] }
      : undefined,
    include: { organizer: { include: { commissionOverride: true, listingFeeOverride: true } } },
    orderBy: { createdAt: "desc" },
  });

  return (
    <Container className="py-12 space-y-6">
      <h1 className="font-display text-4xl text-fuchsia">Organizers</h1>
      <AdminNav current="/admin/organizers" />
      <form>
        <input name="q" defaultValue={q} placeholder="Search" className="min-h-12 rounded-2xl bg-card px-4 ring-1 ring-line" />
      </form>
      {applications.map((application) => (
        <Panel key={application.id} title={application.organizationName} tone="lilac">
          <p className="text-sm">
            {application.email} · {application.status}
          </p>
          <p className="mt-2 text-sm">{application.presentation}</p>
          <form action={reviewApplication.bind(null, application.id)} className="mt-4 grid gap-3 md:grid-cols-2">
            <SelectField label="Decision" name="decision" defaultValue="APPROVED">
              <option value="APPROVED">Approve</option>
              <option value="NEEDS_INFO">Request info</option>
              <option value="REJECTED">Reject</option>
            </SelectField>
            <TextAreaField label="Note" name="note" />
            <Button type="submit">Save review</Button>
          </form>
          {application.organizer ? (
            <form
              action={saveOrganizerOverrides.bind(null, application.organizer.id)}
              className="mt-4 grid gap-3 rounded-2xl bg-card p-4"
            >
              <Field
                label="Commission % override (empty = inherit global 20%, 0 = explicit zero, 15 remains if you set it)"
                name="commissionRate"
                defaultValue={application.organizer.commissionOverride?.ratePercent?.toString() ?? ""}
              />
              <p className="text-xs">
                Overrides apply only to new bookings. Completed bookings and accepted snapshots are
                not rewritten.
              </p>
              <Field
                label="Listing fee EUR (empty = inherit global)"
                name="listingFeeEuros"
                defaultValue={
                  application.organizer.listingFeeOverride?.amountCents != null
                    ? String(application.organizer.listingFeeOverride.amountCents / 100)
                    : ""
                }
              />
              <label className="flex gap-2 text-sm">
                <input
                  type="checkbox"
                  name="listingExempt"
                  defaultChecked={application.organizer.listingFeeOverride?.exempt}
                />
                Listing fee exemption
              </label>
              <Button type="submit" variant="secondary">
                Save overrides
              </Button>
            </form>
          ) : null}
        </Panel>
      ))}
    </Container>
  );
}
