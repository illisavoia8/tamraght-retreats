import { redirect } from "next/navigation";
import { Container } from "@/components/ui/container";
import { AdminNav } from "@/components/portal/admin-nav";
import { Button } from "@/components/ui/button";
import { Field, SelectField, TextAreaField } from "@/components/ui/field";
import { requireAdmin } from "@/lib/session";
import { prisma } from "@/lib/db";
import { adminCreateRetreat } from "@/actions/mvp-admin";

export default async function AdminNewRetreatPage() {
  const session = await requireAdmin();
  if (!session) redirect("/");
  const [organizers, categories] = await Promise.all([
    prisma.organizerProfile.findMany({ orderBy: { displayName: "asc" } }),
    prisma.retreatCategory.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);

  return (
    <Container className="max-w-2xl space-y-6 py-12">
      <AdminNav current="/admin/retreats" />
      <h1 className="font-display text-4xl text-fuchsia">Create retreat</h1>
      <form action={adminCreateRetreat} className="space-y-4 rounded-3xl bg-card p-6 ring-1 ring-line">
        <SelectField label="Organizer" name="organizerId" required>
          <option value="">Choose</option>
          {organizers.map((organizer) => (
            <option key={organizer.id} value={organizer.id}>
              {organizer.displayName} ({organizer.status})
            </option>
          ))}
        </SelectField>
        <Field label="Title" name="title" required />
        <TextAreaField label="Short description" name="shortDescription" />
        <TextAreaField label="Full description" name="fullDescription" />
        <SelectField label="Type" name="categoryId">
          <option value="">Choose</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </SelectField>
        <Field label="Tamraght location" name="locationLabel" defaultValue="Tamraght, Morocco" />
        <Field label="Languages (comma)" name="languages" defaultValue="English" />
        <Button type="submit">Create draft</Button>
      </form>
    </Container>
  );
}
