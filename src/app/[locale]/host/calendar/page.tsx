import { redirect } from "next/navigation";
import { Container } from "@/components/ui/container";
import { HostNav } from "@/components/portal/host-nav";
import { Button } from "@/components/ui/button";
import { Field, SelectField } from "@/components/ui/field";
import { Panel } from "@/components/ui/panel";
import { requireSession } from "@/lib/session";
import { prisma } from "@/lib/db";
import { addRetreatDate, updateRetreatDate } from "@/actions/calendar";
import { formatDateRange } from "@/lib/format";

export default async function HostCalendarPage() {
  const session = await requireSession();
  if (!session) redirect("/sign-in?next=/host/calendar");
  const organizer = await prisma.organizerProfile.findUnique({
    where: { userId: session.user.id },
    include: {
      retreats: {
        orderBy: { title: "asc" },
        include: {
          editions: { orderBy: { startDate: "asc" }, include: { pricingOptions: true } },
        },
      },
    },
  });
  if (!organizer || organizer.status !== "APPROVED") redirect("/host");

  return (
    <Container className="space-y-6 py-12">
      <h1 className="font-display text-4xl text-fuchsia">Calendar</h1>
      <p className="text-muted">
        Update availability on your listings, including after they are published. Removing a date
        with open requests is handled by admin.
      </p>
      <HostNav current="/host/calendar" />
      {organizer.retreats.map((retreat) => (
        <Panel key={retreat.id} title={retreat.title} tone="lilac">
          <p className="mb-4 text-sm text-muted">
            Status {retreat.status.replaceAll("_", " ").toLowerCase()}. Saving dates updates the
            existing edition — it does not create a duplicate week.
          </p>
          <ul className="space-y-4">
            {retreat.editions.map((edition) => (
              <li key={edition.id} className="rounded-2xl bg-warm p-4">
                <p className="mb-3 text-sm">
                  {formatDateRange(edition.startDate, edition.endDate)} · {edition.availability} ·{" "}
                  {edition.remainingSpots} places
                </p>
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
              </li>
            ))}
          </ul>
          <form action={addRetreatDate.bind(null, retreat.id)} className="mt-6 grid gap-3 rounded-2xl bg-card p-4 md:grid-cols-2">
            <Field label="Start" name="startDate" type="date" required />
            <Field label="End" name="endDate" type="date" required />
            <Field label="Places" name="totalSpots" type="number" defaultValue={8} required />
            <Field label="Price EUR" name="price" type="number" step="0.01" defaultValue={890} />
            <SelectField label="Availability" name="availability" defaultValue="AVAILABLE">
              <option value="AVAILABLE">Available</option>
              <option value="UNAVAILABLE">Unavailable</option>
            </SelectField>
            <Button type="submit">Add another date</Button>
          </form>
        </Panel>
      ))}
    </Container>
  );
}
