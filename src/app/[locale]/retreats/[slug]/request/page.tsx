import { notFound } from "next/navigation";
import { Container } from "@/components/ui/container";
import { RequestForm } from "@/components/retreats/request-form";
import { loadRetreatBySlug } from "@/lib/snapshot";
import { findPublicRetreatBySlug, isPubliclyListed } from "@/lib/catalogue";
import { requireSession } from "@/lib/session";
import { isEditionRequestable, syncExpiredAvailability } from "@/lib/availability";
import { Link } from "@/i18n/navigation";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

export default async function RequestPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const session = await requireSession();
  const { slug } = await params;
  const listed = await findPublicRetreatBySlug(slug);
  if (!listed) notFound();
  await syncExpiredAvailability();
  const retreat = await loadRetreatBySlug(slug);
  if (!retreat || !isPubliclyListed(retreat)) notFound();

  const editions = retreat.editions.filter(isEditionRequestable).map((edition) => ({
    id: edition.id,
    startDate: edition.startDate.toISOString(),
    endDate: edition.endDate.toISOString(),
    remainingSpots: edition.remainingSpots,
    days: edition.days,
  }));

  return (
    <Container className="max-w-3xl py-12">
      <Link href={`/retreats/${retreat.slug}`} className="text-sm text-fuchsia underline">
        Back to {retreat.title}
      </Link>
      <p className="mt-4 text-xs uppercase tracking-[0.16em] text-orange">Request</p>
      <h1 className="mt-2 font-display text-4xl text-fuchsia">{retreat.title}</h1>
      <p className="mt-3 text-muted">
        Send a request. We will review it manually. This does not book a place and does not take
        payment.
      </p>
      <div className="mt-8">
        <RequestForm
          retreatId={retreat.id}
          slug={retreat.slug}
          signedIn={Boolean(session)}
          defaultName={session?.user.name ?? ""}
          defaultEmail={session?.user.email ?? ""}
          editions={editions}
        />
      </div>
    </Container>
  );
}
