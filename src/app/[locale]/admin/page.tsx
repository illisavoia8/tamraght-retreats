import { redirect } from "next/navigation";
import { Container } from "@/components/ui/container";
import { AdminNav } from "@/components/portal/admin-nav";
import { Panel } from "@/components/ui/panel";
import { requireAdmin } from "@/lib/session";
import { prisma } from "@/lib/db";
import { Link } from "@/i18n/navigation";

export default async function AdminPage() {
  const session = await requireAdmin();
  if (!session) redirect("/");
  const [applications, retreats, requests, welfare] = await Promise.all([
    prisma.organizerProfile.count({ where: { status: "PENDING_REVIEW" } }),
    prisma.retreat.count({ where: { status: { in: ["SUBMITTED", "IN_REVIEW", "PENDING_REVIEW"] } } }),
    prisma.enquiry.count({ where: { status: { in: ["NEW", "CONTACTED", "IN_REVIEW"] } } }),
    prisma.organizerProfile.count({ where: { animalWelfareStatus: "PENDING_REVIEW" } }),
  ]);

  return (
    <Container className="py-12">
      <h1 className="font-display text-4xl text-fuchsia">Administration</h1>
      <div className="mt-6">
        <AdminNav current="/admin" />
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <Panel title="Applications" tone="lilac">
          <p className="text-3xl">{applications}</p>
          <Link href="/admin/organizers" className="text-sm underline">Review</Link>
        </Panel>
        <Panel title="Listings in review">
          <p className="text-3xl">{retreats}</p>
          <Link href="/admin/retreats" className="text-sm underline">Moderate</Link>
        </Panel>
        <Panel title="Open requests" tone="aqua">
          <p className="text-3xl">{requests}</p>
          <Link href="/admin/requests" className="text-sm underline">Open</Link>
        </Panel>
        <Panel title="Welfare pending">
          <p className="text-3xl">{welfare}</p>
          <Link href="/admin/organizers" className="text-sm underline">Review</Link>
        </Panel>
      </div>
    </Container>
  );
}
