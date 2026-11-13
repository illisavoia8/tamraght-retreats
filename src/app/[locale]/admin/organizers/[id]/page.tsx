import { notFound, redirect } from "next/navigation";
import { Container } from "@/components/ui/container";
import { AdminNav } from "@/components/portal/admin-nav";
import { Button } from "@/components/ui/button";
import { Field, SelectField, TextAreaField } from "@/components/ui/field";
import { Panel } from "@/components/ui/panel";
import { requireAdmin } from "@/lib/session";
import { prisma } from "@/lib/db";
import { saveOrganizerAdmin } from "@/actions/mvp-admin";
import { reviewAnimalWelfare } from "@/actions/welfare";
import { ANIMAL_WELFARE_STATEMENTS } from "@/lib/animal-welfare";
import { Link } from "@/i18n/navigation";

export default async function AdminOrganizerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requireAdmin();
  if (!session) redirect("/");
  const { id } = await params;
  const organizer = await prisma.organizerProfile.findUnique({
    where: { id },
    include: {
      retreats: true,
      images: true,
      welfareDeclarations: { orderBy: { createdAt: "desc" }, take: 5 },
      user: true,
    },
  });
  if (!organizer) notFound();

  return (
    <Container className="space-y-6 py-12">
      <AdminNav current="/admin/organizers" />
      <h1 className="font-display text-4xl text-fuchsia">{organizer.displayName}</h1>
      <p className="text-sm text-muted">
        Verification {organizer.status} · welfare {organizer.animalWelfareStatus}
      </p>
      <form action={saveOrganizerAdmin.bind(null, organizer.id)} className="grid gap-4 rounded-3xl bg-card p-6 ring-1 ring-line">
        <Field label="Name" name="displayName" defaultValue={organizer.displayName} />
        <TextAreaField label="Description" name="bio" defaultValue={organizer.bio ?? ""} />
        <Field label="Tamraght location" name="locationLabel" defaultValue={organizer.locationLabel ?? "Tamraght, Morocco"} />
        <Field label="Contact email" name="contactEmail" defaultValue={organizer.contactEmail ?? ""} />
        <Field label="Phone" name="phone" defaultValue={organizer.phone ?? ""} />
        <Field label="WhatsApp" name="whatsapp" defaultValue={organizer.whatsapp ?? ""} />
        <Field label="Website" name="website" defaultValue={organizer.website ?? ""} />
        <Field label="Instagram" name="instagram" defaultValue={organizer.instagram ?? ""} />
        <Field label="Facebook" name="facebook" defaultValue={organizer.facebook ?? ""} />
        <TextAreaField label="Admin review notes" name="adminReviewNotes" defaultValue={organizer.adminReviewNotes ?? ""} />
        <label className="text-sm">
          Logo
          <input type="file" name="logo" className="mt-2 block" />
        </label>
        <label className="text-sm">
          Gallery image
          <input type="file" name="gallery" className="mt-2 block" />
        </label>
        <Button type="submit">Save profile</Button>
      </form>
      <Panel title="Animal-welfare review" tone="lilac">
        <ul className="list-disc pl-5 text-sm text-muted">
          {ANIMAL_WELFARE_STATEMENTS.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <p className="mt-3 text-sm">
          Accepted {organizer.animalWelfareAcceptedAt?.toISOString().slice(0, 10) ?? "not yet"} by{" "}
          {organizer.animalWelfareAcceptedByName ?? "—"}
        </p>
        <form action={reviewAnimalWelfare} className="mt-4 grid gap-3 md:grid-cols-2">
          <input type="hidden" name="target" value="organizer" />
          <input type="hidden" name="id" value={organizer.id} />
          <SelectField label="Decision" name="decision" defaultValue="APPROVED">
            <option value="APPROVED">Approve compliance</option>
            <option value="REJECTED">Reject</option>
            <option value="SUSPENDED">Suspend non-compliant</option>
          </SelectField>
          <TextAreaField label="Reason" name="reason" />
          <Button type="submit">Save welfare review</Button>
        </form>
      </Panel>
      <Panel title="Associated retreats">
        <ul className="space-y-2 text-sm">
          {organizer.retreats.map((retreat) => (
            <li key={retreat.id}>
              <Link href={`/admin/retreats/${retreat.id}`} className="underline">
                {retreat.title}
              </Link>{" "}
              · {retreat.status}
            </li>
          ))}
        </ul>
      </Panel>
    </Container>
  );
}
