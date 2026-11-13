import { notFound, redirect } from "next/navigation";
import { Container } from "@/components/ui/container";
import { AdminNav } from "@/components/portal/admin-nav";
import { Button } from "@/components/ui/button";
import { SelectField, TextAreaField } from "@/components/ui/field";
import { Panel, StatusBadge } from "@/components/ui/panel";
import { requireAdmin } from "@/lib/session";
import { prisma } from "@/lib/db";
import { adminUpdateRequestAction } from "@/actions/requests";
import { REQUEST_STATUSES, REQUEST_STATUS_LABELS, isRequestStatus } from "@/lib/requests/status";

export default async function AdminRequestDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requireAdmin();
  if (!session) redirect("/");
  const { id } = await params;
  const request = await prisma.enquiry.findUnique({
    where: { id },
    include: { retreat: true, edition: true, organizer: true, user: true },
  });
  if (!request) notFound();

  return (
    <Container className="max-w-3xl space-y-6 py-12">
      <AdminNav current="/admin/requests" />
      <div>
        <p className="text-xs uppercase tracking-[0.16em] text-orange">{request.publicRef}</p>
        <h1 className="font-display text-4xl text-fuchsia">{request.retreat.title}</h1>
        <StatusBadge>
          {isRequestStatus(request.status) ? REQUEST_STATUS_LABELS[request.status] : request.status}
        </StatusBadge>
      </div>
      <Panel title="Guest">
        <ul className="space-y-1 text-sm">
          <li>Name: {request.name}</li>
          <li>Email: {request.email}</li>
          <li>Country: {request.country || "—"}</li>
          <li>WhatsApp: {request.whatsapp || "—"}</li>
          <li>Participants: {request.guests}</li>
          <li>Dates: {request.datesLabel || "—"}</li>
          <li>Notes: {request.message}</li>
          <li>Organizer note: {request.organizerReply || "—"}</li>
          <li>Account user: {request.user?.email || "guest session missing"}</li>
        </ul>
      </Panel>
      <form action={adminUpdateRequestAction.bind(null, request.id)} className="space-y-4 rounded-3xl bg-card p-6 ring-1 ring-line">
        <SelectField label="Status" name="status" defaultValue={request.status}>
          {REQUEST_STATUSES.map((status) => (
            <option key={status} value={status}>
              {REQUEST_STATUS_LABELS[status]}
            </option>
          ))}
        </SelectField>
        <TextAreaField label="Internal notes" name="adminNotes" defaultValue={request.adminNotes ?? ""} />
        <Button type="submit">Update request</Button>
      </form>
      <p className="text-sm text-muted">
        Changing status does not collect payment and does not auto-confirm from an email or receipt.
      </p>
    </Container>
  );
}
