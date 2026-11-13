import { notFound, redirect } from "next/navigation";
import { Container } from "@/components/ui/container";
import { Panel, StatusBadge } from "@/components/ui/panel";
import { Button } from "@/components/ui/button";
import { TextAreaField } from "@/components/ui/field";
import { requireSession } from "@/lib/session";
import { prisma } from "@/lib/db";
import { organizerAccept, organizerDecline } from "@/actions/bookings";
import { sendMessage } from "@/actions/account";
import { formatMoney } from "@/lib/utils";

export default async function HostBookingDetail({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireSession();
  if (!session) redirect("/sign-in");
  const { paymentsVisibleToUsers } = await import("@/lib/mvp");
  if (!paymentsVisibleToUsers()) redirect("/host/requests");
  const organizer = await prisma.organizerProfile.findUnique({ where: { userId: session.user.id } });
  if (!organizer) redirect("/host");
  const { id } = await params;
  const booking = await prisma.booking.findFirst({
    where: { id, organizerId: organizer.id },
    include: {
      guest: { include: { guestProfile: true } },
      retreat: true,
      edition: true,
      guests: true,
      extras: true,
      payments: true,
    },
  });
  if (!booking) notFound();
  const conversation = await prisma.conversation.findUnique({
    where: { bookingId: booking.id },
    include: { messages: { include: { sender: true }, orderBy: { createdAt: "asc" } } },
  });

  return (
    <Container className="space-y-6 py-12">
      <h1 className="font-display text-4xl text-fuchsia">{booking.publicRef}</h1>
      <div className="flex gap-2">
        <StatusBadge>{booking.status}</StatusBadge>
        <StatusBadge>{booking.paymentStatus}</StatusBadge>
      </div>
      {booking.status === "REQUESTED" ? (
        <div className="flex flex-wrap gap-3">
          <form action={organizerAccept.bind(null, booking.id)}>
            <Button type="submit">Accept request</Button>
          </form>
          <form action={organizerDecline.bind(null, booking.id)} className="flex gap-2">
            <input name="reason" placeholder="Reason" className="rounded-2xl bg-card px-3 ring-1 ring-line" />
            <Button type="submit" variant="ghost">
              Decline
            </Button>
          </form>
        </div>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2">
        <Panel title="Authorized participant data" tone="lilac">
          <p>{booking.guest.name}</p>
          <p>{booking.guest.email}</p>
          <p>{booking.guest.guestProfile?.phone}</p>
          <ul className="mt-3 text-sm">
            {booking.guests.map((guest) => (
              <li key={guest.id}>
                {guest.fullName} {guest.dietary ? `· ${guest.dietary}` : ""}
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Money">
          <p>Agreed total {formatMoney(booking.customerTotal, booking.currency)}</p>
          <p>
            Platform 20% {formatMoney(booking.platformShareAmount, booking.currency)} · {booking.platformShareStatus}
            {booking.platformShareDueAt ? ` · due ${booking.platformShareDueAt.toISOString().slice(0, 10)}` : ""}
            {booking.platformVerifiedAt ? " · verified" : " · not a confirmed hold until verified"}
          </p>
          <p>
            Your 80% {formatMoney(booking.organizerBalanceAmount, booking.currency)} · {booking.organizerShareStatus}
            {booking.organizerShareDueAt ? ` · due ${booking.organizerShareDueAt.toISOString().slice(0, 10)}` : ""}
          </p>
          <p className="mt-2 text-xs">
            {booking.bothPaymentsDueImmediately
              ? "Both payments are due immediately because confirmation is within the configured window of the start date. The booking is not confirmed until both are verified."
              : "The verified 20% holds the reservation. You collect the 80% balance by the due date. We do not invoice you a second 20%."}
          </p>
        </Panel>
      </div>

      <Panel title="Messages" tone="aqua">
        {conversation?.messages.map((message) => (
          <p key={message.id} className="text-sm">
            <strong>{message.sender.name}:</strong> {message.body}
          </p>
        ))}
        <form action={sendMessage} className="mt-4 space-y-3">
          <input type="hidden" name="bookingId" value={booking.id} />
          <TextAreaField label="Reply" name="body" />
          <Button type="submit">Send</Button>
        </form>
      </Panel>
    </Container>
  );
}
