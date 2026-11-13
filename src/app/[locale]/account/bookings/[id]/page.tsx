import { notFound, redirect } from "next/navigation";
import { Container } from "@/components/ui/container";
import { Panel, StatusBadge } from "@/components/ui/panel";
import { Field, TextAreaField } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { requireSession } from "@/lib/session";
import { prisma } from "@/lib/db";
import { formatMoney } from "@/lib/utils";
import { guestAcceptSummary, guestCancelRequest, reportExternalPayment, submitReview } from "@/actions/bookings";
import { sendMessage } from "@/actions/account";
import { paymentCapability } from "@/lib/payments/capability";
import { guestPaymentPublicCopy } from "@/lib/payments/copy";
import { getCommercialConfig } from "@/lib/settings";
import { ENQUIRY_LIFECYCLE, SHARE_STATUS } from "@/lib/payments/two-share";
import { paymentsVisibleToUsers } from "@/lib/mvp";

export default async function AccountBookingDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  if (!paymentsVisibleToUsers()) redirect("/account/requests");
  const session = await requireSession();
  if (!session) redirect("/sign-in");
  const { id } = await params;
  const booking = await prisma.booking.findFirst({
    where: { id, guestId: session.user.id },
    include: {
      retreat: { include: { organizer: { include: { payoutProfile: true } } } },
      edition: true,
      payments: true,
      refunds: true,
      guests: true,
      extras: true,
      documents: true,
      review: true,
    },
  });
  if (!booking) notFound();
  const conversation = await prisma.conversation.findUnique({
    where: { bookingId: booking.id },
    include: { messages: { orderBy: { createdAt: "asc" }, include: { sender: true } } },
  });
  const capability = paymentCapability();
  const config = await getCommercialConfig();
  const snapshot = booking.financialSnapshot as {
    whoCollects?: string;
    platformBank?: {
      accountHolder?: string;
      iban?: string;
      bic?: string;
      bankName?: string;
      currency?: string;
      feesFxRules?: string;
    };
  } | null;
  const bank = snapshot?.platformBank;
  const canAcceptSummary =
    booking.enquiryLifecycle === ENQUIRY_LIFECYCLE.SUMMARY_SENT ||
    booking.enquiryLifecycle === ENQUIRY_LIFECYCLE.AVAILABILITY_CONFIRMED;
  const canCancel = ["REQUESTED", "ACCEPTED", "AWAITING_PAYMENT", "HOLD"].includes(booking.status);

  return (
    <Container className="space-y-6 py-12">
      <div>
        <p className="text-xs uppercase tracking-[0.16em] text-orange">{booking.publicRef}</p>
        <h1 className="font-display text-4xl text-fuchsia">{booking.retreat.title}</h1>
        <div className="mt-2 flex flex-wrap gap-2">
          <StatusBadge>{booking.status}</StatusBadge>
          <StatusBadge>{booking.paymentStatus}</StatusBadge>
          <StatusBadge>{booking.enquiryLifecycle}</StatusBadge>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Panel title="Amounts" tone="lilac">
          <ul className="space-y-1 text-sm">
            <li>Customer total: {formatMoney(booking.customerTotal, booking.currency)}</li>
            <li>
              20% to Tamraght Retreats: {formatMoney(booking.platformShareAmount, booking.currency)} ·{" "}
              {booking.platformShareStatus}
              {booking.platformShareDueAt ? ` · due ${booking.platformShareDueAt.toISOString().slice(0, 10)}` : ""}
            </li>
            <li>
              80% to organizer: {formatMoney(booking.organizerBalanceAmount, booking.currency)} ·{" "}
              {booking.organizerShareStatus}
              {booking.organizerShareDueAt ? ` · due ${booking.organizerShareDueAt.toISOString().slice(0, 10)}` : ""}
            </li>
            <li>
              {booking.bothPaymentsDueImmediately
                ? "Both payments due immediately (within the configured window of the start date)."
                : "20% holds the reservation after verification; 80% due before the start window."}
            </li>
            <li>Paid: {formatMoney(booking.paidAmount, booking.currency)}</li>
            <li>Refunded: {formatMoney(booking.refundedAmount, booking.currency)}</li>
            {booking.providerFeeNonRefundableAmount > 0 ? (
              <li>
                Non-refundable provider costs:{" "}
                {formatMoney(booking.providerFeeNonRefundableAmount, booking.currency)}
              </li>
            ) : null}
            <li>Pay by: {booking.payByAt?.toISOString().slice(0, 16) ?? "—"}</li>
            <li>Balance deadline: {booking.balanceDueAt?.toISOString().slice(0, 10) ?? "—"}</li>
          </ul>
          <p className="mt-3 text-xs">{snapshot?.whoCollects}</p>
        </Panel>
        <Panel title="Payment">
          <p className="text-sm">{guestPaymentPublicCopy(capability)}</p>
          <p className="mt-2 text-xs">
            Email or a receipt upload does not confirm payment. A reservation is held only after the
            20% is manually verified{booking.bothPaymentsDueImmediately ? ", and confirmed only after both payments are verified" : ""}.
          </p>
          {booking.platformShareStatus === SHARE_STATUS.INSTRUCTIONS_SENT ||
          booking.platformShareStatus === SHARE_STATUS.PENDING_VERIFICATION ||
          bank ? (
            <div className="mt-3 space-y-1 text-sm">
              <p>Pay only the 20% share to the company account. Use reference {booking.platformPaymentReference}.</p>
              {bank ? (
                <ul className="list-disc pl-5">
                  <li>Account holder: {bank.accountHolder}</li>
                  <li>IBAN: {bank.iban}</li>
                  <li>BIC: {bank.bic || "—"}</li>
                  <li>Bank: {bank.bankName || "—"}</li>
                  <li>Currency: {bank.currency}</li>
                  <li>{bank.feesFxRules}</li>
                </ul>
              ) : config.bank.configured ? (
                <p className="text-xs">Instructions were sent by email. Open that message for the company account details.</p>
              ) : (
                <p className="text-xs">Company bank details are not configured yet. Wait for admin instructions. Do not send money to an invented account.</p>
              )}
            </div>
          ) : (
            <p className="mt-3 text-xs">Payment instructions appear here after availability is confirmed and you accept the summary.</p>
          )}
        </Panel>
      </div>

      {canAcceptSummary ? (
        <Panel title="Accept summary" tone="lilac">
          <p className="text-sm">This accepts the quoted total and 20/80 split. It does not confirm payment.</p>
          <form action={guestAcceptSummary.bind(null, booking.id)} className="mt-3">
            <Button type="submit">I accept the summary</Button>
          </form>
        </Panel>
      ) : null}

      {booking.status === "AWAITING_PAYMENT" || booking.platformShareStatus === SHARE_STATUS.INSTRUCTIONS_SENT ? (
        <Panel title="Report a transfer">
          <p className="text-sm">Reporting a transfer does not confirm it. Admin verifies the company credit separately.</p>
          <form action={reportExternalPayment.bind(null, booking.id)} className="mt-3 space-y-3">
            <input type="hidden" name="kind" value="BOOKING_DEPOSIT" />
            <Field label="Amount EUR" name="amount" type="number" step="0.01" required />
            <Field label="Bank reference" name="reference" required />
            <TextAreaField label="Notes" name="notes" />
            <Button type="submit">Report transfer</Button>
          </form>
        </Panel>
      ) : null}

      {canCancel ? (
        <Panel title="Cancel request">
          <form action={guestCancelRequest.bind(null, booking.id)} className="space-y-3">
            <TextAreaField label="Reason" name="reason" />
            <Button type="submit" variant="ghost">Cancel this request</Button>
          </form>
        </Panel>
      ) : null}

      <Panel title="Guests and extras">
        <ul className="text-sm">
          {booking.guests.map((guest) => (
            <li key={guest.id}>
              {guest.fullName}
              {guest.isLeadGuest ? " (lead)" : ""}
            </li>
          ))}
        </ul>
        {booking.extras.map((extra) => (
          <p key={extra.id} className="text-sm">
            {extra.name}: {formatMoney(extra.amount, extra.currency)}
          </p>
        ))}
      </Panel>

      <Panel title="Messages" tone="aqua">
        <div className="space-y-2 text-sm">
          {conversation?.messages.map((message) => (
            <p key={message.id}>
              <strong>{message.sender.name}:</strong> {message.body}
            </p>
          ))}
        </div>
        <form action={sendMessage} className="mt-4 space-y-3">
          <input type="hidden" name="bookingId" value={booking.id} />
          <TextAreaField label="Message" name="body" required />
          <Button type="submit">Send</Button>
        </form>
      </Panel>

      <Panel title="Documents">
        {booking.documents.length ? (
          booking.documents.map((doc) => (
            <p key={doc.id}>
              <a className="underline" href={`/api/media/${doc.storageKey}`}>
                {doc.originalName}
              </a>
            </p>
          ))
        ) : (
          <p className="text-sm">No documents yet.</p>
        )}
      </Panel>

      {booking.status === "COMPLETED" && !booking.review ? (
        <Panel title="Review">
          <form action={submitReview.bind(null, booking.id)} className="space-y-3">
            <Field label="Overall (1-5)" name="overall" type="number" min={1} max={5} required />
            <TextAreaField label="Review" name="body" />
            <Button type="submit">Submit for moderation</Button>
          </form>
        </Panel>
      ) : booking.review ? (
        <Panel title="Review">
          <p>Status: {booking.review.moderationStatus}</p>
        </Panel>
      ) : null}
    </Container>
  );
}
