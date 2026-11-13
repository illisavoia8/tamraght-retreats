import { redirect } from "next/navigation";
import { Container } from "@/components/ui/container";
import { AdminNav } from "@/components/portal/admin-nav";
import { Button } from "@/components/ui/button";
import { Field, SelectField, TextAreaField } from "@/components/ui/field";
import { Panel } from "@/components/ui/panel";
import { requireAdmin } from "@/lib/session";
import { prisma } from "@/lib/db";
import { getCommercialConfig } from "@/lib/settings";
import { paymentCapability } from "@/lib/payments/capability";
import {
  confirmPaymentAction,
  failPaymentAction,
  saveFinanceSettings,
  waiveListingFee,
} from "@/actions/admin";
import { overrideHandlingCopy } from "@/lib/payments/copy";
import { formatMoney } from "@/lib/utils";

export default async function AdminFinancePage() {
  const session = await requireAdmin();
  if (!session) redirect("/");
  const { paymentsVisibleToUsers } = await import("@/lib/mvp");
  if (!paymentsVisibleToUsers()) redirect("/admin");
  const config = await getCommercialConfig();
  const capability = paymentCapability();
  const [payments, commissions, publications] = await Promise.all([
    prisma.payment.findMany({ orderBy: { createdAt: "desc" }, take: 30, include: { booking: true } }),
    prisma.commission.findMany({ include: { booking: true, organizer: true }, orderBy: { createdAt: "desc" } }),
    prisma.listingPublication.findMany({ include: { retreat: true }, orderBy: { createdAt: "desc" } }),
  ]);

  return (
    <Container className="space-y-6 py-12">
      <h1 className="font-display text-4xl text-fuchsia">Fees, commissions, payments</h1>
      <AdminNav current="/admin/finance" />

      <Panel title="Capability" tone="lilac">
        <ul className="text-sm space-y-1">
          {capability.notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
        <p className="mt-2 text-xs">Missing: {capability.missingCredentials.join(", ") || "none"}</p>
      </Panel>

      <Panel title="Global commercial rules">
        <form action={saveFinanceSettings} className="grid gap-3 md:grid-cols-2">
          <Field
            label="Global commission % (default 20 for new bookings)"
            name="commission"
            defaultValue={config.globalCommissionPercent ?? 20}
          />
          <p className="md:col-span-2 text-xs text-muted">{overrideHandlingCopy()}</p>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="guestFeeEnabled" defaultChecked={config.guestFeeEnabled} />
            Guest fee enabled (keep off — do not add a guest fee to offset commission)
          </label>
          <Field label="Guest fee %" name="guestFeePercent" defaultValue={config.guestFeePercent ?? ""} />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="extrasInBase" defaultChecked={config.extrasInCommissionableBase} />
            Extras in commissionable base
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="discountsInBase" defaultChecked={config.discountsInCommissionableBase} />
            Discounts reduce commissionable base
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="taxesInBase" defaultChecked={config.taxesInCommissionableBase} />
            Taxes in commissionable base
          </label>
          <Field
            label="Listing fee EUR (empty = unset, collection off)"
            name="listingFeeEuros"
            defaultValue={config.listingFeeAmountCents != null ? config.listingFeeAmountCents / 100 : ""}
          />
          <Field label="Publication days" name="publicationDays" defaultValue={config.listingPublicationDays} />
          <SelectField label="If listing rejected after fee" name="rejectedTreatment" defaultValue={config.listingFeeIfRejected}>
            <option value="no_refund">No refund</option>
            <option value="credit">Credit</option>
            <option value="refund">Refund</option>
          </SelectField>
          <TextAreaField label="Fee conditions shown before payment" name="listingConditions" defaultValue={config.listingFeeConditions} />
          <Field
            label={`Balance due days before start (default ${config.balanceDueDaysBefore})`}
            name="balanceDueDays"
            defaultValue={config.balanceDueDaysBefore}
          />
          <Field label="Company account holder" name="bankHolder" defaultValue={config.bank.accountHolder} />
          <Field label="Company IBAN (never invent)" name="bankIban" defaultValue={config.bank.iban} />
          <Field label="Company BIC" name="bankBic" defaultValue={config.bank.bic} />
          <Field label="Bank name" name="bankName" defaultValue={config.bank.bankName} />
          <Field label="Bank currency" name="bankCurrency" defaultValue={config.bank.currency} />
          <TextAreaField
            label="Fee / FX rules (required before payment instructions)"
            name="bankFeesFx"
            defaultValue={config.bank.feesFxRules}
          />
          <TextAreaField
            label="Customer booking / payment terms"
            name="customerTerms"
            defaultValue={config.customerBookingTerms}
          />
          <Field
            label="Fiscal label for the 20% (accountant; do not auto-call deposit)"
            name="fiscalLabel"
            defaultValue={config.platformShareFiscalLabel}
          />
          <p className="md:col-span-2 text-xs text-muted">
            Bank details are sent only when configured, the organizer agreement is accepted, and customer terms
            are set. Empty IBAN fields stay empty. Invoices stay off until tax config is validated.
          </p>
          <Button type="submit">Save rules</Button>
        </form>
      </Panel>

      <Panel title="Payments awaiting confirmation" tone="aqua">
        {payments.map((payment) => (
          <div key={payment.id} className="mb-3 rounded-2xl bg-card p-3 text-sm">
            {payment.kind} · {formatMoney(payment.grossAmount, payment.currency)} · {payment.status} ·{" "}
            {payment.reference} · {payment.booking?.publicRef}
            {payment.status === "PENDING_CONFIRMATION" ? (
              <div className="mt-2 flex gap-3">
                <form action={confirmPaymentAction.bind(null, payment.id)}>
                  <label className="mr-2 text-xs">
                    <input type="checkbox" name="confirm" /> confirm
                  </label>
                  <Button type="submit">Confirm</Button>
                </form>
                <form action={failPaymentAction.bind(null, payment.id)}>
                  <input name="reason" placeholder="Reason" className="mr-2 rounded-2xl px-2 ring-1 ring-line" />
                  <Button type="submit" variant="ghost">
                    Fail
                  </Button>
                </form>
              </div>
            ) : null}
          </div>
        ))}
      </Panel>

      <Panel title="Listing publications">
        {publications.map((row) => (
          <form key={row.id} action={waiveListingFee.bind(null, row.id)} className="mb-3 text-sm">
            {row.retreat.title} · {row.status} · {formatMoney(row.amountCents, row.currency)}
            <label className="ml-3">
              <input type="checkbox" name="confirm" /> waive
            </label>
            <input name="reason" placeholder="Reason" className="mx-2 rounded-2xl px-2 ring-1 ring-line" />
            <Button type="submit" variant="secondary">
              Waive
            </Button>
          </form>
        ))}
      </Panel>

      <Panel title="Commission ledger">
        <p className="mb-3 text-xs">
          The 20% guest payment to the company is the commission. Organizers are not invoiced a
          second 20%. Status here is projected until the 20% is manually verified.
        </p>
        {commissions.map((row) => (
          <p key={row.id} className="mb-2 text-sm">
            {row.booking.publicRef} · {row.organizer.displayName} · {row.status} ·{" "}
            {formatMoney(row.amount, row.currency)} withheld {formatMoney(row.withheldAmount, row.currency)} ·{" "}
            {row.source}
          </p>
        ))}
      </Panel>
    </Container>
  );
}
