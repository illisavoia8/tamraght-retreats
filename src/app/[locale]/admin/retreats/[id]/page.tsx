import { notFound, redirect } from "next/navigation";
import { Container } from "@/components/ui/container";
import { AdminNav } from "@/components/portal/admin-nav";
import { Button } from "@/components/ui/button";
import { Field, SelectField, TextAreaField } from "@/components/ui/field";
import { Panel, StatusBadge } from "@/components/ui/panel";
import { requireAdmin } from "@/lib/session";
import { prisma } from "@/lib/db";
import { adminModerateRetreat, adminSaveRetreat } from "@/actions/mvp-admin";
import { addRetreatDate, removeRetreatDate, updateRetreatDate } from "@/actions/calendar";
import { reviewAnimalWelfare } from "@/actions/welfare";
import { ANIMAL_WELFARE_STATEMENTS } from "@/lib/animal-welfare";
import { syncExpiredAvailability } from "@/lib/availability";

export default async function AdminRetreatDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requireAdmin();
  if (!session) redirect("/");
  await syncExpiredAvailability();
  const { id } = await params;
  const [retreat, categories] = await Promise.all([
    prisma.retreat.findUnique({
      where: { id },
      include: {
        organizer: true,
        inclusions: true,
        exclusions: true,
        editions: { orderBy: { startDate: "asc" }, include: { pricingOptions: true } },
      },
    }),
    prisma.retreatCategory.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);
  if (!retreat) notFound();

  return (
    <Container className="space-y-6 py-12">
      <AdminNav current="/admin/retreats" />
      <div>
        <h1 className="font-display text-4xl text-fuchsia">{retreat.title}</h1>
        <p className="mt-2 text-sm">
          <StatusBadge>{retreat.status}</StatusBadge> · {retreat.organizer.displayName} · welfare{" "}
          {retreat.animalWelfareStatus}
        </p>
      </div>

      <form action={adminSaveRetreat.bind(null, retreat.id)} className="space-y-4 rounded-3xl bg-card p-6 ring-1 ring-line">
        <Field label="Title" name="title" defaultValue={retreat.title} />
        <TextAreaField label="Short description" name="shortDescription" defaultValue={retreat.shortDescription ?? ""} />
        <TextAreaField label="Full description" name="fullDescription" defaultValue={retreat.fullDescription ?? ""} />
        <SelectField label="Type" name="categoryId" defaultValue={retreat.categoryId ?? ""}>
          <option value="">Choose</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </SelectField>
        <Field label="Tamraght location" name="locationLabel" defaultValue={retreat.locationLabel} />
        <Field label="Languages (comma)" name="languages" defaultValue={retreat.languages.join(", ")} />
        <Field label="Group size min" name="groupSizeMin" type="number" defaultValue={retreat.groupSizeMin ?? ""} />
        <Field label="Group size max" name="groupSizeMax" type="number" defaultValue={retreat.groupSizeMax ?? ""} />
        <TextAreaField
          label="Included (one per line)"
          name="inclusions"
          defaultValue={retreat.inclusions.map((item) => item.label).join("\n")}
        />
        <TextAreaField
          label="Excluded (one per line)"
          name="exclusions"
          defaultValue={retreat.exclusions.map((item) => item.label).join("\n")}
        />
        <TextAreaField label="Internal notes" name="reviewNotes" defaultValue={retreat.reviewNotes ?? ""} />
        <label className="block text-sm">
          Cover image
          <input type="file" name="cover" className="mt-2 block" />
        </label>
        <label className="block text-sm">
          Gallery image
          <input type="file" name="gallery" className="mt-2 block" />
        </label>
        <Button type="submit">Save listing</Button>
      </form>

      <Panel title="Publication" tone="lilac">
        <form action={adminModerateRetreat.bind(null, retreat.id)} className="grid gap-3 md:grid-cols-2">
          <SelectField label="Decision" name="decision">
            <option value="APPROVE">Approve and publish</option>
            <option value="PENDING">Pending review</option>
            <option value="REJECT">Reject</option>
            <option value="SUSPEND">Suspend</option>
            <option value="ARCHIVE">Archive</option>
          </SelectField>
          <TextAreaField label="Note" name="note" />
          <Button type="submit">Save status</Button>
        </form>
      </Panel>

      <Panel title="Calendar / availability">
        <p className="mb-4 text-sm text-muted">
          Manual dates only. Expired start dates are marked unavailable automatically. No external
          calendar sync.
        </p>
        <ul className="space-y-4">
          {retreat.editions.map((edition) => (
            <li key={edition.id} className="rounded-2xl bg-warm p-4">
              <form action={updateRetreatDate.bind(null, edition.id)} className="grid gap-3 md:grid-cols-2">
                <Field
                  label="Start"
                  name="startDate"
                  type="date"
                  defaultValue={edition.startDate.toISOString().slice(0, 10)}
                />
                <Field
                  label="End"
                  name="endDate"
                  type="date"
                  defaultValue={edition.endDate.toISOString().slice(0, 10)}
                />
                <Field label="Places" name="totalSpots" type="number" defaultValue={edition.totalSpots} />
                <SelectField label="Availability" name="availability" defaultValue={edition.availability}>
                  <option value="AVAILABLE">Available</option>
                  <option value="UNAVAILABLE">Unavailable</option>
                </SelectField>
                <Button type="submit">Update date</Button>
              </form>
              <form action={removeRetreatDate.bind(null, edition.id)} className="mt-2">
                <Button type="submit" variant="ghost">
                  Remove date
                </Button>
              </form>
            </li>
          ))}
        </ul>
        <form action={addRetreatDate.bind(null, retreat.id)} className="mt-6 grid gap-3 rounded-2xl bg-peach p-4 md:grid-cols-2">
          <Field label="Start" name="startDate" type="date" required />
          <Field label="End" name="endDate" type="date" required />
          <Field label="Places" name="totalSpots" type="number" defaultValue={8} required />
          <Field label="Price EUR" name="price" type="number" step="0.01" defaultValue={890} />
          <SelectField label="Availability" name="availability" defaultValue="AVAILABLE">
            <option value="AVAILABLE">Available</option>
            <option value="UNAVAILABLE">Unavailable</option>
          </SelectField>
          <Button type="submit">Add date</Button>
        </form>
      </Panel>

      <Panel title="Animal-welfare" tone="aqua">
        <ul className="list-disc pl-5 text-sm text-muted">
          {ANIMAL_WELFARE_STATEMENTS.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <p className="mt-3 text-sm">
          Listing confirmation: {retreat.animalWelfareConfirmedAt?.toISOString().slice(0, 10) ?? "not yet"} by{" "}
          {retreat.animalWelfareConfirmedByName ?? "—"}
        </p>
        <form action={reviewAnimalWelfare} className="mt-4 grid gap-3 md:grid-cols-2">
          <input type="hidden" name="target" value="retreat" />
          <input type="hidden" name="id" value={retreat.id} />
          <SelectField label="Decision" name="decision">
            <option value="APPROVED">Approve badge</option>
            <option value="REJECTED">Reject</option>
            <option value="SUSPENDED">Suspend non-compliant</option>
          </SelectField>
          <TextAreaField label="Reason" name="reason" />
          <Button type="submit">Save welfare review</Button>
        </form>
      </Panel>
    </Container>
  );
}
