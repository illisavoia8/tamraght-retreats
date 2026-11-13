import { redirect } from "next/navigation";
import { Container } from "@/components/ui/container";
import { AdminNav } from "@/components/portal/admin-nav";
import { Button } from "@/components/ui/button";
import { Field, TextAreaField } from "@/components/ui/field";
import { Panel, StatusBadge } from "@/components/ui/panel";
import { requireAdmin } from "@/lib/session";
import { prisma } from "@/lib/db";
import { adminCancelBooking } from "@/actions/bookings";
import {
  completeBooking,
  confirmAvailabilityAction,
  confirmHeldBookingAction,
  recordCancellationSharesAction,
  recordGuestAcceptedAction,
  recordRefundAction,
  sendBookingSummaryAction,
  sendOrganizerBalanceInstructionsAction,
  sendPlatformShareInstructionsAction,
  verifyOrganizerShareAction,
  verifyPlatformShareAction,
} from "@/actions/admin";
import { formatMoney } from "@/lib/utils";
import { toCsv } from "@/lib/csv";
import { guestPaymentTimingCopy, PAYMENT_TIMING_COPY } from "@/lib/payments/copy";
import { getCommercialConfig } from "@/lib/settings";
import { isConfirmedHold } from "@/lib/payments/two-share";

export default async function AdminBookingsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  const session = await requireAdmin();
  if (!session) redirect("/");
  const { paymentsVisibleToUsers } = await import("@/lib/mvp");
  if (!paymentsVisibleToUsers()) redirect("/admin/requests");
  const { q, status } = await searchParams;
  const config = await getCommercialConfig();
  const [bookings, enquiries] = await Promise.all([
    prisma.booking.findMany({
      where: {
        status: status ? (status as never) : undefined,
        OR: q
          ? [{ publicRef: { contains: q, mode: "insensitive" } }, { guest: { email: { contains: q, mode: "insensitive" } } }]
          : undefined,
      },
      include: { retreat: true, guest: true, edition: true, payments: true, refunds: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.enquiry.findMany({
      include: { retreat: true },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
  ]);
  const csv = toCsv(
    bookings.map((booking) => ({
      ref: booking.publicRef,
      status: booking.status,
      lifecycle: booking.enquiryLifecycle,
      total: booking.customerTotal,
      platform: booking.platformShareAmount,
      organizer: booking.organizerBalanceAmount,
      platformDue: booking.platformShareDueAt?.toISOString() ?? "",
      organizerDue: booking.organizerShareDueAt?.toISOString() ?? "",
      bothNow: booking.bothPaymentsDueImmediately,
    })),
  );

  return (
    <Container className="space-y-6 py-12">
      <h1 className="font-display text-4xl text-fuchsia">Requests and bookings</h1>
      <AdminNav current="/admin/bookings" />
      <p className="text-sm text-muted">{PAYMENT_TIMING_COPY}</p>
      {enquiries.length ? (
        <Panel title="Email / contact enquiries (not bookings)" tone="aqua">
          <ul className="space-y-2 text-sm">
            {enquiries.map((enquiry) => (
              <li key={enquiry.id}>
                {enquiry.publicRef} · {enquiry.retreat.title} · {enquiry.email} · {enquiry.status} ·{" "}
                {enquiry.guests} guests
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs">
            Mailto / contact-us notes stay here. They do not confirm availability or payment. The
            operational path is a signed-in request below.
          </p>
        </Panel>
      ) : null}
      <form className="flex flex-wrap gap-3">
        <input name="q" defaultValue={q} placeholder="Search" className="min-h-12 rounded-2xl bg-card px-4 ring-1 ring-line" />
        <input name="status" defaultValue={status} placeholder="STATUS" className="min-h-12 rounded-2xl bg-card px-4 ring-1 ring-line" />
        <button className="rounded-full bg-fuchsia-deep px-5 text-white">Filter</button>
        <a
          className="self-center text-sm underline"
          href={`data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`}
          download="bookings.csv"
        >
          CSV
        </a>
      </form>
      {bookings.map((booking) => {
        const held = isConfirmedHold({
          platformShareStatus: booking.platformShareStatus,
          organizerShareStatus: booking.organizerShareStatus,
          bothPaymentsDueImmediately: booking.bothPaymentsDueImmediately,
        });
        return (
          <Panel key={booking.id} title={booking.publicRef} tone="card">
            <p className="text-sm">
              {booking.retreat.title} · {booking.guest.email} · <StatusBadge>{booking.status}</StatusBadge> ·{" "}
              {booking.enquiryLifecycle} · {formatMoney(booking.customerTotal, booking.currency)}
            </p>
            <p className="mt-2 text-sm">
              Agreed total {formatMoney(booking.customerTotal, booking.currency)} · 20%{" "}
              {formatMoney(booking.platformShareAmount, booking.currency)} ({booking.platformShareStatus}, due{" "}
              {booking.platformShareDueAt?.toISOString().slice(0, 10) ?? "—"}) · 80%{" "}
              {formatMoney(booking.organizerBalanceAmount, booking.currency)} ({booking.organizerShareStatus}, due{" "}
              {booking.organizerShareDueAt?.toISOString().slice(0, 10) ?? "—"})
            </p>
            <p className="mt-1 text-xs">
              Ref {booking.platformPaymentReference ?? "—"} ·{" "}
              {booking.bothPaymentsDueImmediately
                ? `both due immediately (within ${booking.balanceDueDaysBeforeSnapshot ?? config.balanceDueDaysBefore} days of start)`
                : `20% holds after verification; 80% due ${booking.balanceDueDaysBeforeSnapshot ?? 30} days before start`}
              · confirmed hold: {held ? "yes" : "no"}
            </p>
            <p className="mt-2 text-xs">{guestPaymentTimingCopy(booking.balanceDueDaysBeforeSnapshot ?? config.balanceDueDaysBefore)}</p>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              <form action={confirmAvailabilityAction.bind(null, booking.id)}>
                <Button type="submit" variant="secondary">Confirm availability</Button>
              </form>
              <form action={sendBookingSummaryAction.bind(null, booking.id)}>
                <Button type="submit" variant="secondary">Send summary</Button>
              </form>
              <form action={recordGuestAcceptedAction.bind(null, booking.id)}>
                <Button type="submit" variant="secondary">Guest accepted summary</Button>
              </form>
              <form action={sendPlatformShareInstructionsAction.bind(null, booking.id)}>
                <Button type="submit">Send 20% instructions</Button>
              </form>
              <form action={verifyPlatformShareAction.bind(null, booking.id)} className="space-y-2">
                <Field label="20% bank reference" name="reference" />
                <label className="flex gap-2 text-sm">
                  <input type="checkbox" name="confirm" /> I verified the company credit
                </label>
                <Button type="submit">Verify 20%</Button>
              </form>
              <form action={sendOrganizerBalanceInstructionsAction.bind(null, booking.id)} className="space-y-2">
                <TextAreaField label="Organizer payment instructions (do not invent IBANs)" name="instructions" />
                <Button type="submit" variant="secondary">Send 80% instructions</Button>
              </form>
              <form action={verifyOrganizerShareAction.bind(null, booking.id)} className="space-y-2">
                <Field label="80% reference" name="reference" />
                <label className="flex gap-2 text-sm">
                  <input type="checkbox" name="confirm" /> I verified the organizer payment
                </label>
                <Button type="submit">Verify 80%</Button>
              </form>
              <form action={confirmHeldBookingAction.bind(null, booking.id)}>
                <Button type="submit" variant="secondary">Confirm hold / booking</Button>
              </form>
              <form action={recordCancellationSharesAction.bind(null, booking.id)} className="space-y-2">
                <TextAreaField label="Cancellation: who refunds which share" name="notes" defaultValue={booking.cancellationShareNotes ?? ""} />
                <Button type="submit" variant="ghost">Save cancellation notes</Button>
              </form>
              <form action={completeBooking.bind(null, booking.id)}>
                <Button type="submit" variant="secondary">Mark completed</Button>
              </form>
              <form action={adminCancelBooking.bind(null, booking.id)} className="space-y-2">
                <TextAreaField label="Cancel reason" name="reason" />
                <label className="flex gap-2 text-sm">
                  <input type="checkbox" name="confirm" /> Confirm cancellation
                </label>
                <Button type="submit" variant="ghost">Cancel booking</Button>
              </form>
              <form action={recordRefundAction.bind(null, booking.id)} className="space-y-2">
                <Field label="Refund EUR" name="amount" type="number" step="0.01" />
                <Field label="Reference" name="reference" />
                <label className="flex gap-2 text-sm">
                  <input type="checkbox" name="confirm" /> Confirm refund
                </label>
                <Button type="submit">Record refund</Button>
              </form>
            </div>
          </Panel>
        );
      })}
    </Container>
  );
}
