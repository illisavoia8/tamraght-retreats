import { redirect } from "next/navigation";
import { Container } from "@/components/ui/container";
import { PortalNav } from "@/components/portal/nav";
import { requireSession } from "@/lib/session";
import { prisma } from "@/lib/db";
import { Link } from "@/i18n/navigation";
import { StatusBadge } from "@/components/ui/panel";
import { REQUEST_STATUS_LABELS, isRequestStatus } from "@/lib/requests/status";

export default async function AccountRequestsPage() {
  const session = await requireSession();
  if (!session) redirect("/sign-in?next=/account/requests");
  const requests = await prisma.enquiry.findMany({
    where: { userId: session.user.id },
    include: { retreat: true, edition: true },
    orderBy: { createdAt: "desc" },
  });

  return (
    <Container className="py-12">
      <h1 className="font-display text-4xl text-fuchsia">Your requests</h1>
      <div className="mt-6">
        <PortalNav
          items={[
            { href: "/account", label: "Overview" },
            { href: "/account/requests", label: "Requests", current: true },
            { href: "/account/favorites", label: "Favorites" },
            { href: "/account/messages", label: "Messages" },
          ]}
        />
      </div>
      {requests.length ? (
        <div className="overflow-x-auto rounded-3xl bg-card ring-1 ring-line">
          <table className="min-w-full text-sm">
            <thead className="bg-peach text-left">
              <tr>
                <th className="p-3">Reference</th>
                <th className="p-3">Retreat</th>
                <th className="p-3">Dates</th>
                <th className="p-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((request) => (
                <tr key={request.id} className="border-t border-line">
                  <td className="p-3">
                    <Link href={`/account/requests/${request.id}`} className="text-fuchsia underline">
                      {request.publicRef}
                    </Link>
                  </td>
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
        <p className="mt-8 rounded-3xl bg-warm p-6">You have not sent a request yet.</p>
      )}
    </Container>
  );
}
