import { notFound } from "next/navigation";
import { Container } from "@/components/ui/container";
import { ContactToBook } from "@/components/bookings/contact-to-book";
import { getOfficialBookingEmail, retreatPublicUrl } from "@/lib/email/booking-contact";
import { getCommercialConfig } from "@/lib/settings";
import { loadRetreatBySlug } from "@/lib/snapshot";
import { formatDateRange, durationLabel, lowestPrice, mealLabel, roomLabel } from "@/lib/format";
import { formatMoney } from "@/lib/utils";
import { publicImageSrc } from "@/lib/uploads";
import { requireSession } from "@/lib/session";
import { toggleFavorite } from "@/actions/bookings";
import { prisma } from "@/lib/db";

export default async function RetreatPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const retreat = await loadRetreatBySlug(slug);
  if (!retreat || !retreat.isListed) notFound();
  const session = await requireSession();
  const saved = session
    ? await prisma.favorite.findUnique({
        where: { userId_retreatId: { userId: session.user.id, retreatId: retreat.id } },
      })
    : null;
  const cover = retreat.images.find((image) => image.role === "COVER") ?? retreat.images[0];
  const price = lowestPrice(retreat.editions);
  const publishedReviews = retreat.reviews.filter((review) => review.publishedAt);
  const config = await getCommercialConfig();
  const bookingEmail = getOfficialBookingEmail();
  const nextEdition = retreat.editions.find((edition) => edition.status === "SCHEDULED");

  return (
    <Container className="py-12">
      <div className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr]">
        <div>
          <p className="text-xs uppercase tracking-[0.16em] text-orange">{retreat.organizer.displayName}</p>
          <h1 className="mt-2 font-display text-4xl text-fuchsia">{retreat.title}</h1>
          <p className="mt-4 text-lg text-muted">{retreat.shortDescription}</p>
          <div className="mt-6 overflow-hidden rounded-3xl bg-peach">
            {cover ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={publicImageSrc(cover.storageKey)} alt="" className="aspect-[16/9] w-full object-cover" />
            ) : (
              <div className="aspect-[16/9]" />
            )}
          </div>
          <div className="prose-retreat mt-8">
            <p>{retreat.fullDescription}</p>
          </div>
          {retreat.highlights.length ? (
            <section className="mt-8 rounded-3xl bg-peach p-6">
              <h2 className="font-display text-2xl text-fuchsia">Highlights</h2>
              <ul className="mt-3 grid gap-2">
                {retreat.highlights.map((item) => (
                  <li key={item.id}>{item.label}</li>
                ))}
              </ul>
            </section>
          ) : null}
          {retreat.programDays.length ? (
            <section className="mt-8 space-y-4">
              <h2 className="font-display text-2xl text-fuchsia">Day by day</h2>
              {retreat.programDays.map((day) => (
                <article key={day.id} className="rounded-3xl bg-card p-5 ring-1 ring-line">
                  <h3 className="font-display text-xl text-fuchsia">
                    Day {day.dayNumber}: {day.title}
                  </h3>
                  <p className="mt-2 text-muted">{day.description}</p>
                </article>
              ))}
            </section>
          ) : null}
        </div>
        <aside className="space-y-4">
          <div className="rounded-3xl bg-card p-6 ring-1 ring-line">
            <p className="text-sm text-muted">{retreat.locationLabel}</p>
            <p className="mt-2 text-2xl font-semibold text-fuchsia">
              {price ? `from ${formatMoney(price.amount, price.currency)}` : "Price on request"}
            </p>
            <p className="mt-2 text-sm">
              {mealLabel(retreat.mealPlan)} · {roomLabel(retreat.roomStyle)}
            </p>
            <p className="mt-2 text-sm">Contact us to book. Availability must be confirmed.</p>
            <div className="mt-5 flex flex-col gap-3">
              <ContactToBook
                email={bookingEmail}
                title={retreat.title}
                url={retreatPublicUrl(retreat.slug)}
                dates={nextEdition ? formatDateRange(nextEdition.startDate, nextEdition.endDate) : undefined}
                windowDays={config.balanceDueDaysBefore}
              />
              {session ? (
                <form action={toggleFavorite.bind(null, retreat.id)}>
                  <button className="text-sm text-fuchsia underline">
                    {saved ? "Remove from favorites" : "Save to favorites"}
                  </button>
                </form>
              ) : null}
            </div>
          </div>
          <div className="rounded-3xl bg-warm p-6">
            <h2 className="font-display text-xl text-fuchsia">Departures</h2>
            <ul className="mt-3 space-y-3 text-sm">
              {retreat.editions
                .filter((edition) => edition.status === "SCHEDULED")
                .map((edition) => (
                  <li key={edition.id}>
                    {formatDateRange(edition.startDate, edition.endDate)} ·{" "}
                    {durationLabel(edition.days, edition.nights)} · {edition.remainingSpots} left
                  </li>
                ))}
            </ul>
          </div>
          {retreat.inclusions.length ? (
            <div className="rounded-3xl bg-peach p-6">
              <h2 className="font-display text-xl text-fuchsia">Included</h2>
              <ul className="mt-3 space-y-1 text-sm">
                {retreat.inclusions.map((item) => (
                  <li key={item.id}>{item.label}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {publishedReviews.length ? (
            <div className="rounded-3xl bg-card p-6 ring-1 ring-line">
              <h2 className="font-display text-xl text-fuchsia">Reviews</h2>
              {publishedReviews.map((review) => (
                <p key={review.id} className="mt-3 text-sm">
                  {review.overall}/5 — {review.body}
                </p>
              ))}
            </div>
          ) : null}
        </aside>
      </div>
    </Container>
  );
}
