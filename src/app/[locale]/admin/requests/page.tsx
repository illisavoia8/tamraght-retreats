import { redirect } from "next/navigation";
import { Container } from "@/components/ui/container";
import { AdminNav } from "@/components/portal/admin-nav";
import { Panel, StatusBadge } from "@/components/ui/panel";
import { requireAdmin } from "@/lib/session";
import { prisma } from "@/lib/db";
import { Link } from "@/i18n/navigation";
import { REQUEST_STATUSES, REQUEST_STATUS_LABELS, isRequestStatus } from "@/lib/requests/status";

export default async function AdminRequestsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const session = await requireAdmin();
  if (!session) redirect("/");
  const { status } = await searchParams;
  const requests = await prisma.enquiry.findMany({
    where: status && isRequestStatus(status) ? { status } : undefined,
    include: { retreat: true, organizer: true },
    orderBy: { createdAt: "desc" },
  });

  return (
    <Container className="space-y-6 py-12">
      <h1 className="font-display text-4xl text-fuchsia">Requests</h1>
      <AdminNav current="/admin/requests" />
      <div className="flex flex-wrap gap-2">
        <Link href="/admin/requests" className="rounded-full bg-peach px-4 py-2 text-sm">
          All
        </Link>
        {REQUEST_STATUSES.map((item) => (
          <Link
            key={item}
            href={`/admin/requests?status=${item}`}
            className="rounded-full bg-peach px-4 py-2 text-sm"
          >
            {REQUEST_STATUS_LABELS[item]}
          </Link>
        ))}
      </div>
      {requests.length ? (
        requests.map((request) => (
          <Panel key={request.id} title={request.publicRef} tone="lilac">
            <p className="text-sm">
              {request.retreat.title} · {request.name} · {request.email} ·{" "}
              <StatusBadge>
                {isRequestStatus(request.status)
                  ? REQUEST_STATUS_LABELS[request.status]
                  : request.status}
              </StatusBadge>
            </p>
            <Link href={`/admin/requests/${request.id}`} className="mt-3 inline-block text-sm underline">
              Open request
            </Link>
          </Panel>
        ))
      ) : (
        <p className="rounded-3xl bg-warm p-6">No requests yet.</p>
      )}
    </Container>
  );
}
