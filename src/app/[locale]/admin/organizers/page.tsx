import { redirect } from "next/navigation";
import { Container } from "@/components/ui/container";
import { AdminNav } from "@/components/portal/admin-nav";
import { Button } from "@/components/ui/button";
import { SelectField, TextAreaField } from "@/components/ui/field";
import { Panel, StatusBadge } from "@/components/ui/panel";
import { requireAdmin } from "@/lib/session";
import { prisma } from "@/lib/db";
import { reviewApplication } from "@/actions/admin";
import { reviewOrganizerProfile } from "@/actions/mvp-admin";
import { Link } from "@/i18n/navigation";

export default async function AdminOrganizersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const session = await requireAdmin();
  if (!session) redirect("/");
  const { q } = await searchParams;
  const [profiles, applications] = await Promise.all([
    prisma.organizerProfile.findMany({
      where: q
        ? {
            OR: [
              { displayName: { contains: q, mode: "insensitive" } },
              { contactEmail: { contains: q, mode: "insensitive" } },
            ],
          }
        : undefined,
      include: { user: true, retreats: { select: { id: true, title: true, status: true } } },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.organizerApplication.findMany({
      where: q
        ? {
            OR: [
              { organizationName: { contains: q, mode: "insensitive" } },
              { email: { contains: q, mode: "insensitive" } },
            ],
          }
        : undefined,
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return (
    <Container className="space-y-6 py-12">
      <h1 className="font-display text-4xl text-fuchsia">Organizers</h1>
      <AdminNav current="/admin/organizers" />
      <form>
        <input
          name="q"
          defaultValue={q}
          placeholder="Search"
          className="min-h-12 rounded-2xl bg-card px-4 ring-1 ring-line"
        />
      </form>
      {profiles.map((profile) => (
        <Panel key={profile.id} title={profile.displayName} tone="lilac">
          <p className="text-sm">
            <StatusBadge>{profile.status}</StatusBadge> · welfare{" "}
            <StatusBadge>{profile.animalWelfareStatus}</StatusBadge> · {profile.locationLabel}
          </p>
          <p className="mt-2 text-sm">{profile.bio}</p>
          <p className="mt-2 text-sm">
            Associated retreats:{" "}
            {profile.retreats.map((retreat) => `${retreat.title} (${retreat.status})`).join(", ") || "none"}
          </p>
          <Link href={`/admin/organizers/${profile.id}`} className="mt-3 inline-block text-sm underline">
            Open profile
          </Link>
          <form action={reviewOrganizerProfile.bind(null, profile.id)} className="mt-4 grid gap-3 md:grid-cols-2">
            <SelectField label="Status" name="decision" defaultValue={profile.status}>
              <option value="DRAFT">Draft</option>
              <option value="PENDING_REVIEW">Pending review</option>
              <option value="APPROVED">Approve</option>
              <option value="REJECTED">Reject</option>
              <option value="SUSPENDED">Suspend</option>
            </SelectField>
            <TextAreaField label="Admin review notes" name="note" defaultValue={profile.adminReviewNotes ?? ""} />
            <Button type="submit">Save organizer review</Button>
          </form>
        </Panel>
      ))}
      <h2 className="font-display text-2xl text-fuchsia">Applications</h2>
      {applications.map((application) => (
        <Panel key={application.id} title={application.organizationName}>
          <p className="text-sm">
            {application.email} · {application.status}
          </p>
          <form action={reviewApplication.bind(null, application.id)} className="mt-4 grid gap-3 md:grid-cols-2">
            <SelectField label="Decision" name="decision" defaultValue="APPROVED">
              <option value="APPROVED">Approve</option>
              <option value="NEEDS_INFO">Request info</option>
              <option value="REJECTED">Reject</option>
            </SelectField>
            <TextAreaField label="Note" name="note" />
            <Button type="submit">Save application review</Button>
          </form>
        </Panel>
      ))}
    </Container>
  );
}
