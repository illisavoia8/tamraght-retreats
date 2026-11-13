import { redirect } from "next/navigation";
import { Container } from "@/components/ui/container";
import { PortalNav } from "@/components/portal/nav";
import { Panel } from "@/components/ui/panel";
import { requireSession } from "@/lib/session";
import { prisma } from "@/lib/db";
import { formatMoney } from "@/lib/utils";
import { toCsv } from "@/lib/csv";
import { reportListingFee } from "@/actions/bookings";
import { Field } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import {
  ORGANIZER_COMMERCIAL_AGREEMENT_TEXT,
  organizerCommissionPublicCopy,
  PAYMENT_TIMING_COPY,
} from "@/lib/payments/copy";
import { getCommercialConfig } from "@/lib/settings";
import { organizerAgreementAccepted } from "@/lib/payments/two-share";
import { acceptCommercialAgreement } from "@/actions/organizer";

export default async function HostFinancePage() {
  const { paymentsVisibleToUsers } = await import("@/lib/mvp");
  if (!paymentsVisibleToUsers()) redirect("/host");
  const session = await requireSession();
  if (!session) redirect("/sign-in");
  const organizer = await prisma.organizerProfile.findUnique({
    where: { userId: session.user.id },
    include: {
      commissions: { include: { booking: true } },
      listingPublications: { include: { retreat: true } },
      bookings: true,
    },
  });
  if (!organizer) redirect("/host");
  const config = await getCommercialConfig();
  const agreed = organizerAgreementAccepted(organizer);
  const csv = toCsv(
    organizer.bookings.map((booking) => ({
      ref: booking.publicRef,
      status: booking.status,
      total: booking.customerTotal,
      platform20: booking.platformShareAmount,
      platformStatus: booking.platformShareStatus,
      organizer80: booking.organizerBalanceAmount,
      organizerStatus: booking.organizerShareStatus,
      platformDue: booking.platformShareDueAt?.toISOString() ?? "",
      organizerDue: booking.organizerShareDueAt?.toISOString() ?? "",
      bothNow: booking.bothPaymentsDueImmediately,
    })),
  );

  return (
    <Container className="space-y-6 py-12">
      <h1 className="font-display text-4xl text-fuchsia">Finance</h1>
      <PortalNav
        items={[
          { href: "/host", label: "Overview" },
          { href: "/host/bookings", label: "Bookings" },
          { href: "/host/finance", label: "Finance", current: true },
        ]}
      />
      <Panel title="How collection works" tone="lilac">
        <p className="text-sm">{organizerCommissionPublicCopy(undefined, 20, config.balanceDueDaysBefore)}</p>
        <p className="mt-2 text-sm">{PAYMENT_TIMING_COPY}</p>
        <p className="mt-2 text-xs">
          Commercial agreement: {agreed ? `accepted ${organizer.commercialAgreementAcceptedAt?.toISOString().slice(0, 10)} (${organizer.commercialAgreementVersion})` : "not accepted — payment instructions stay off for your retreats"}.
        </p>
        {agreed ? null : (
          <form action={acceptCommercialAgreement} className="mt-4 space-y-3">
            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" name="acceptAgreement" required className="mt-1" />
              {ORGANIZER_COMMERCIAL_AGREEMENT_TEXT}
            </label>
            <Button type="submit">Accept commercial conditions</Button>
          </form>
        )}
      </Panel>
      <Panel title="Listing fees">
        {organizer.listingPublications.map((row) => (
          <div key={row.id} className="mb-4 text-sm">
            <p>
              {row.retreat.title} · {row.status} · {formatMoney(row.amountCents, row.currency)} ·{" "}
              {row.publicationDays} days · auto-renew off
            </p>
            <p className="mt-1 text-xs">
              Paying this fee is not editorial approval. If the listing is later rejected, treatment is{" "}
              {row.rejectedFeeTreatment ?? "no_refund"}.
            </p>
            {row.status === "DUE" ? (
              <form action={reportListingFee.bind(null, row.id)} className="mt-2 grid gap-2 md:grid-cols-2">
                <Field label="Amount EUR" name="amount" type="number" step="0.01" defaultValue={row.amountCents / 100} />
                <Field label="Payment reference" name="reference" required />
                <Button type="submit">Report fee payment</Button>
              </form>
            ) : null}
          </div>
        ))}
      </Panel>
      <Panel title="Bookings — total, 20% verified, 80% still to collect" tone="aqua">
        {organizer.bookings.length ? (
          organizer.bookings.map((booking) => (
            <p key={booking.id} className="text-sm">
              {booking.publicRef} · total {formatMoney(booking.customerTotal, booking.currency)} · platform 20%{" "}
              {formatMoney(booking.platformShareAmount, booking.currency)} {booking.platformShareStatus}
              {booking.platformVerifiedAt ? " (verified)" : ""} · your 80%{" "}
              {formatMoney(booking.organizerBalanceAmount, booking.currency)} {booking.organizerShareStatus}
              {booking.organizerShareDueAt ? ` due ${booking.organizerShareDueAt.toISOString().slice(0, 10)}` : ""}
            </p>
          ))
        ) : (
          <p className="text-sm">No bookings yet.</p>
        )}
      </Panel>
      <Panel title="Exportable statement">
        <a
          className="text-fuchsia underline"
          href={`data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`}
          download="tamraght-organizer-statement.csv"
        >
          Download CSV
        </a>
      </Panel>
    </Container>
  );
}
