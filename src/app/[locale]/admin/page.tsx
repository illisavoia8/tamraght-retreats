import { redirect } from "next/navigation";
import { Container } from "@/components/ui/container";
import { AdminNav } from "@/components/portal/admin-nav";
import { Panel } from "@/components/ui/panel";
import { requireAdmin } from "@/lib/session";
import { prisma } from "@/lib/db";
import { paymentCapability } from "@/lib/payments/capability";
import { Link } from "@/i18n/navigation";

export default async function AdminPage() {
  const session = await requireAdmin();
  if (!session) redirect("/");
  const [
    applications,
    retreats,
    bookings,
    payments,
    reviews,
  ] = await Promise.all([
    prisma.organizerApplication.count({ where: { status: "SUBMITTED" } }),
    prisma.retreat.count({ where: { status: { in: ["SUBMITTED", "IN_REVIEW"] } } }),
    prisma.booking.count({ where: { status: { in: ["REQUESTED", "AWAITING_PAYMENT", "DISPUTED"] } } }),
    prisma.payment.count({ where: { status: "PENDING_CONFIRMATION" } }),
    prisma.review.count({ where: { moderationStatus: "PENDING" } }),
  ]);
  const capability = paymentCapability();

  return (
    <Container className="py-12">
      <h1 className="font-display text-4xl text-fuchsia">Administration</h1>
      <div className="mt-6">
        <AdminNav current="/admin" />
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <Panel title="Applications" tone="lilac">
          <p className="text-3xl">{applications}</p>
          <Link href="/admin/organizers" className="text-sm underline">Review</Link>
        </Panel>
        <Panel title="Listings in review">
          <p className="text-3xl">{retreats}</p>
          <Link href="/admin/retreats" className="text-sm underline">Moderate</Link>
        </Panel>
        <Panel title="Live bookings" tone="aqua">
          <p className="text-3xl">{bookings}</p>
          <Link href="/admin/bookings" className="text-sm underline">Open</Link>
        </Panel>
        <Panel title="Payments to confirm">
          <p className="text-3xl">{payments}</p>
          <Link href="/admin/finance" className="text-sm underline">Finance</Link>
        </Panel>
        <Panel title="Reviews">
          <p className="text-3xl">{reviews}</p>
          <Link href="/admin/reviews" className="text-sm underline">Moderate</Link>
        </Panel>
        <Panel title="Payment capability" tone="lilac">
          <p className="text-sm">Card capture: {capability.cardCapture}</p>
          <p className="text-sm">Hosted onboarding: {capability.hostedProviderOnboarding}</p>
          <p className="text-xs mt-2">{capability.notes[1]}</p>
        </Panel>
      </div>
    </Container>
  );
}
