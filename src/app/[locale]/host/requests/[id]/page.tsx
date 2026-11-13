import { notFound, redirect } from "next/navigation";
import { Container } from "@/components/ui/container";
import { HostNav } from "@/components/portal/host-nav";
import { Button } from "@/components/ui/button";
import { TextAreaField } from "@/components/ui/field";
import { Panel, StatusBadge } from "@/components/ui/panel";
import { requireSession } from "@/lib/session";
import { prisma } from "@/lib/db";
import { organizerReplyRequestAction } from "@/actions/requests";
import { REQUEST_STATUS_LABELS, isRequestStatus } from "@/lib/requests/status";
import { Link } from "@/i18n/navigation";

export default async function HostRequestDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requireSession();
  if (!session) redirect("/sign-in?next=/host/requests");
  const organizer = await prisma.organizerProfile.findUnique({
    where: { userId: session.user.id },
  });
  if (!organizer || organizer.status !== "APPROVED") redirect("/host");
  const { id } = await params;
  const request = await prisma.enquiry.findFirst({
    where: { id, organizerId: organizer.id },
    include: { retreat: true, edition: true },
  });
  if (!request) notFound();

  return (
    <Container className="max-w-3xl space-y-6 py-12">
      <HostNav current="/host/requests" />
      <Link href="/host/requests" className="text-sm text-fuchsia underline">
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
      <Panel title="Guest" tone="lilac">
        <ul className="space-y-1 text-sm">
          <li>Name: {request.name}</li>
          <li>Email: {request.email}</li>
          <li>Country: {request.country || "—"}</li>
          <li>WhatsApp: {request.whatsapp || "—"}</li>
          <li>Participants: {request.guests}</li>
          <li>Dates: {request.datesLabel || "—"}</li>
          <li>Notes: {request.message}</li>
        </ul>
      </Panel>
      <form action={organizerReplyRequestAction.bind(null, request.id)} className="space-y-4 rounded-3xl bg-card p-6 ring-1 ring-line">
        <TextAreaField
          label="Note for Tamraght Retreats"
          name="organizerReply"
          defaultValue={request.organizerReply ?? ""}
        />
        <Button type="submit">Save note</Button>
      </form>
      <p className="text-sm text-muted">
        Status is updated by Tamraght Retreats (New, Contacted, In review, Approved, Declined,
        Confirmed, Closed). Saving a note does not confirm a place and does not take payment.
      </p>
    </Container>
  );
}
