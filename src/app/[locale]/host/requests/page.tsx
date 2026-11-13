import { redirect } from "next/navigation";
import { Container } from "@/components/ui/container";
import { HostNav } from "@/components/portal/host-nav";
import { StatusBadge } from "@/components/ui/panel";
import { requireSession } from "@/lib/session";
import { prisma } from "@/lib/db";
import { Link } from "@/i18n/navigation";
import { REQUEST_STATUSES, REQUEST_STATUS_LABELS, isRequestStatus } from "@/lib/requests/status";

export default async function HostRequestsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const session = await requireSession();
  if (!session) redirect("/sign-in?next=/host/requests");
  const organizer = await prisma.organizerProfile.findUnique({
    where: { userId: session.user.id },
  });
  if (!organizer || organizer.status !== "APPROVED") redirect("/host");
  const { status } = await searchParams;
  const requests = await prisma.enquiry.findMany({
    where: {
      organizerId: organizer.id,
      status: status && isRequestStatus(status) ? status : undefined,
    },
    include: { retreat: true, edition: true },
    orderBy: { createdAt: "desc" },
  });

  return (
    <Container className="py-12">
      <h1 className="font-display text-4xl text-fuchsia">Request inbox</h1>
      <p className="mt-2 text-muted">
        Guest requests for your retreats. Tamraght Retreats updates status. This is not a payment inbox.
      </p>
      <div className="mt-6">
        <HostNav current="/host/requests" />
      </div>
      <div className="mb-6 flex flex-wrap gap-2">
        <Link
          href="/host/requests"
          className="rounded-full bg-peach px-4 py-2 text-sm hover:bg-peach-light"
        >
          All
        </Link>
        {REQUEST_STATUSES.map((item) => (
          <Link
            key={item}
            href={`/host/requests?status=${item}`}
            className="rounded-full bg-peach px-4 py-2 text-sm hover:bg-peach-light"
          >
            {REQUEST_STATUS_LABELS[item]}
          </Link>
        ))}
      </div>
      {requests.length ? (
        <div className="overflow-x-auto rounded-3xl bg-card ring-1 ring-line">
          <table className="min-w-full text-sm">
            <thead className="bg-peach text-left">
              <tr>
                <th className="p-3">Reference</th>
                <th className="p-3">Guest</th>
                <th className="p-3">Retreat</th>
                <th className="p-3">Dates</th>
                <th className="p-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((request) => (
                <tr key={request.id} className="border-t border-line">
                  <td className="p-3">
                    <Link href={`/host/requests/${request.id}`} className="text-fuchsia underline">
                      {request.publicRef}
                    </Link>
                  </td>
                  <td className="p-3">{request.name}</td>
                  <td className="p-3">{request.retreat.title}</td>
                  <td className="p-3">{request.datesLabel || "—"}</td>
                  <td className="p-3">
                    <StatusBadge>
                      {isRequestStatus(request.status)
                        ? REQUEST_STATUS_LABELS[request.status]
                        : request.status}
                    </StatusBadge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="rounded-3xl bg-warm p-6">No requests in this view yet.</p>
      )}
    </Container>
  );
}
