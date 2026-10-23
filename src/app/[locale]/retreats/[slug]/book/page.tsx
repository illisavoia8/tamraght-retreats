import { notFound } from "next/navigation";
import { Container } from "@/components/ui/container";
import { BookingWizard } from "@/components/bookings/booking-wizard";
import { ContactToBook } from "@/components/bookings/contact-to-book";
import { loadRetreatBySlug } from "@/lib/snapshot";
import { requireSession } from "@/lib/session";
import { getCommercialConfig } from "@/lib/settings";
import { getOfficialBookingEmail, retreatPublicUrl } from "@/lib/email/booking-contact";
import { guestPaymentTimingCopy, GUEST_CONTACT_TO_BOOK_COPY } from "@/lib/payments/copy";

export default async function BookPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const session = await requireSession();
  const { slug } = await params;
  const retreat = await loadRetreatBySlug(slug);
  if (!retreat || !retreat.isListed) notFound();
  const config = await getCommercialConfig();
  const email = getOfficialBookingEmail();
  const editions = retreat.editions
    .filter((edition) => edition.status === "SCHEDULED" && edition.remainingSpots > 0)
    .map((edition) => ({
      id: edition.id,
      startDate: edition.startDate.toISOString(),
      endDate: edition.endDate.toISOString(),
      remainingSpots: edition.remainingSpots,
      pricingOptions: edition.pricingOptions.map((option) => ({
        id: option.id,
        name: option.name,
        occupancy: option.occupancy,
        priceAmount: option.priceAmount,
        currency: option.currency,
        priceBasis: option.priceBasis,
        remainingSpots: option.remainingSpots,
        roomId: option.roomId,
      })),
    }));

  return (
    <Container className="max-w-3xl py-12">
      <p className="text-xs uppercase tracking-[0.16em] text-orange">Booking</p>
      <h1 className="mt-2 font-display text-4xl text-fuchsia">{retreat.title}</h1>
      <p className="mt-3 text-muted">{GUEST_CONTACT_TO_BOOK_COPY}</p>
      <p className="mt-3 text-muted">{guestPaymentTimingCopy(config.balanceDueDaysBefore)}</p>
      <div className="mt-6">
        <ContactToBook
          email={email}
          title={retreat.title}
          url={retreatPublicUrl(retreat.slug)}
          windowDays={config.balanceDueDaysBefore}
        />
      </div>
      {editions.length ? (
        <div className="mt-8">
          <BookingWizard
            retreatId={retreat.id}
            slug={retreat.slug}
            title={retreat.title}
            extras={retreat.extras}
            editions={editions}
            defaultName={session?.user.name ?? ""}
            defaultEmail={session?.user.email ?? ""}
            officialEmail={email}
            windowDays={config.balanceDueDaysBefore}
          />
        </div>
      ) : (
        <p className="mt-8 rounded-3xl bg-warm p-6">No open departures remain.</p>
      )}
    </Container>
  );
}
