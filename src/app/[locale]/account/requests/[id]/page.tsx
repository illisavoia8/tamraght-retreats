import { notFound, redirect } from "next/navigation";
import { Container } from "@/components/ui/container";
import { Panel, StatusBadge } from "@/components/ui/panel";
import { requireSession } from "@/lib/session";
import { prisma } from "@/lib/db";
import { REQUEST_STATUS_LABELS, isRequestStatus } from "@/lib/requests/status";
import { Link } from "@/i18n/navigation";

export default async function AccountRequestDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requireSession();
  if (!session) redirect("/sign-in?next=/account/requests");
  const { id } = await params;
  const request = await prisma.enquiry.findFirst({
    where: { id, userId: session.user.id },
    include: { retreat: true, edition: true, organizer: true },
  });
  if (!request) notFound();

  return (
    <Container className="max-w-3xl space-y-6 py-12">
      <Link href="/account/requests" className="text-sm text-fuchsia underline">
        All requests
      </Link>
      <div>
        <p className="text-xs uppercase tracking-[0.16em] text-orange">{request.publicRef}</p>
        <h1 className="font-display text-4xl text-fuchsia">{request.retreat.title}</h1>
        <div className="mt-2">
          <StatusBadge>
            {isRequestStatus(request.status) ? REQUEST_STATUS_LABELS[request.status] : request.status}
          </StatusBadge>
        </div>
      </div>
      <Panel title="Request" tone="lilac">
        <ul className="space-y-1 text-sm">
          <li>Dates: {request.datesLabel || "—"}</li>
          <li>Participants: {request.guests}</li>
          <li>Name: {request.name}</li>
          <li>Email: {request.email}</li>
          <li>Country: {request.country || "—"}</li>
          <li>WhatsApp: {request.whatsapp || "—"}</li>
          <li>Notes: {request.message}</li>
          <li>Terms accepted: {request.termsAcceptedAt ? "yes" : "no"}</li>
          <li>Animal-welfare accepted: {request.animalWelfareAcceptedAt ? "yes" : "no"}</li>
        </ul>
      </Panel>
      <p className="text-sm text-muted">
        Status updates are made by Tamraght Retreats. An email about this request is not a booking
        or payment confirmation.
      </p>
    </Container>
  );
}
