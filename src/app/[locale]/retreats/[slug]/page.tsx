import { notFound } from "next/navigation";
import { Container } from "@/components/ui/container";
import { ButtonLink } from "@/components/ui/button";
import { loadRetreatBySlug } from "@/lib/snapshot";
import { findPublicRetreatBySlug, isPubliclyListed } from "@/lib/catalogue";
import { formatDateRange, durationLabel, lowestPrice } from "@/lib/format";
import { formatMoney } from "@/lib/utils";
import { publicImageSrc } from "@/lib/uploads";
import { requireSession } from "@/lib/session";
import { toggleFavorite } from "@/actions/bookings";
import { prisma } from "@/lib/db";
import { isEditionRequestable, syncExpiredAvailability } from "@/lib/availability";
import { welfareBadgeVisible } from "@/lib/animal-welfare";
import { displayLanguages } from "@/lib/languages";
import { Link } from "@/i18n/navigation";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

export default async function RetreatPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const listed = await findPublicRetreatBySlug(slug);
  if (!listed) notFound();
  await syncExpiredAvailability();
  const retreat = await loadRetreatBySlug(slug);
  if (!retreat || !isPubliclyListed(retreat)) notFound();

  const session = await requireSession();
  const saved = session
    ? await prisma.favorite.findUnique({
        where: { userId_retreatId: { userId: session.user.id, retreatId: retreat.id } },
      })
    : null;
  const cover = retreat.images.find((image) => image.role === "COVER") ?? retreat.images[0];
  const gallery = retreat.images.filter((image) => image.id !== cover?.id);
  const price = lowestPrice(retreat.editions);
  const requestable = retreat.editions.filter(isEditionRequestable);
  const groupSize =
    retreat.groupSizeMax ||
    retreat.groupSizeMin ||
    requestable[0]?.totalSpots ||
    retreat.editions[0]?.totalSpots;
  const organizerPhoto =
    retreat.organizer.images.find((image) => image.role === "LOGO" || image.role === "PROFILE") ??
    retreat.organizer.images[0];
  const organizerLogo = organizerPhoto ? publicImageSrc(organizerPhoto.storageKey) : null;

  return (
    <Container className="py-12">
      <Link href="/retreats" className="text-sm text-fuchsia underline">
        Back to catalogue
      </Link>
      <div className="mt-4 grid gap-8 lg:grid-cols-[1.2fr_0.8fr]">
        <div>
          <p className="text-xs uppercase tracking-[0.16em] text-orange">
            <Link href={`/organizers/${retreat.organizer.slug}`} className="hover:underline">
              {retreat.organizer.displayName}
            </Link>
          </p>
          <h1 className="mt-2 font-display text-4xl text-fuchsia">{retreat.title}</h1>
          {welfareBadgeVisible(retreat.animalWelfareStatus) ? (
            <p className="mt-3 inline-flex rounded-full bg-orange px-3 py-1 text-xs font-semibold uppercase tracking-wide">
              Animal-welfare reviewed
            </p>
          ) : null}
          <p className="mt-4 text-lg text-muted">{retreat.shortDescription}</p>
          <div className="mt-6 overflow-hidden rounded-3xl bg-peach">
            {cover ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={publicImageSrc(cover.storageKey)} alt="" className="aspect-[16/9] w-full object-cover" />
            ) : (
              <div className="aspect-[16/9]" />
            )}
          </div>
          {gallery.length ? (
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {gallery.map((image) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={image.id}
                  src={publicImageSrc(image.storageKey)}
                  alt=""
                  className="aspect-[4/3] w-full rounded-2xl object-cover"
                />
              ))}
            </div>
          ) : null}
          <div className="prose-retreat mt-8">
            <p>{retreat.fullDescription}</p>
          </div>
          {retreat.highlights.length ? (
            <ul className="mt-6 grid gap-2 sm:grid-cols-2">
              {retreat.highlights.map((item) => (
                <li key={item.id} className="rounded-2xl bg-peach px-4 py-3 text-sm">
                  {item.label}
                </li>
              ))}
            </ul>
          ) : null}
          {retreat.programDays.length ? (
            <section className="mt-10">
              <h2 className="font-display text-3xl text-fuchsia">Programme</h2>
              <ol className="mt-4 space-y-4">
                {retreat.programDays.map((day) => (
                  <li key={day.id} className="rounded-3xl bg-warm p-5">
                    <p className="text-xs uppercase tracking-[0.16em] text-orange">Day {day.dayNumber}</p>
                    <h3 className="mt-1 font-display text-2xl text-fuchsia">{day.title}</h3>
                    {day.description ? <p className="mt-2 text-sm text-muted">{day.description}</p> : null}
                  </li>
                ))}
              </ol>
            </section>
          ) : null}
          {retreat.teachers.length ? (
            <section className="mt-10">
              <h2 className="font-display text-3xl text-fuchsia">Teachers</h2>
              <ul className="mt-4 grid gap-4 sm:grid-cols-2">
                {retreat.teachers.map((teacher) => (
                  <li key={teacher.id} className="rounded-3xl bg-card p-5 ring-1 ring-line">
                    <p className="font-display text-xl text-fuchsia">{teacher.name}</p>
                    {teacher.role ? <p className="text-sm text-orange">{teacher.role}</p> : null}
                    {teacher.bio ? <p className="mt-2 text-sm text-muted">{teacher.bio}</p> : null}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          {retreat.rooms.length ? (
            <section className="mt-10">
              <h2 className="font-display text-3xl text-fuchsia">Rooms</h2>
              <ul className="mt-4 space-y-3">
                {retreat.rooms.map((room) => (
                  <li key={room.id} className="rounded-3xl bg-peach p-5">
                    <p className="font-display text-xl text-fuchsia">{room.name}</p>
                    <p className="text-sm text-muted">
                      Sleeps {room.occupancy}
                      {room.bedType ? ` · ${room.bedType}` : ""}
                    </p>
                    {room.description ? <p className="mt-2 text-sm">{room.description}</p> : null}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
        <aside className="space-y-4">
          <div className="rounded-3xl bg-card p-6 ring-1 ring-line">
            <p className="text-sm text-muted">{retreat.locationLabel}</p>
            <p className="mt-2 text-2xl font-semibold text-fuchsia">
              {price ? `from ${formatMoney(price.amount, price.currency)}` : "Price on request"}
            </p>
            <ul className="mt-4 space-y-1 text-sm text-muted">
              <li>Languages: {displayLanguages(retreat.languages).join(", ") || "On request"}</li>
              <li>Group size: {groupSize ? `up to ${groupSize}` : "On request"}</li>
              {requestable[0] ? (
                <li>Duration: {durationLabel(requestable[0].days, requestable[0].nights)}</li>
              ) : null}
            </ul>
            <p className="mt-3 text-sm">
              Request to join. Availability is confirmed by the team. This is not instant booking and
              not a payment.
            </p>
            <div className="mt-5 flex flex-col gap-3">
              <ButtonLink href={`/retreats/${retreat.slug}/request`}>Request this retreat</ButtonLink>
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
            <h2 className="font-display text-xl text-fuchsia">Availability and prices</h2>
            <ul className="mt-3 space-y-3 text-sm">
              {requestable.length ? (
                requestable.map((edition) => (
                  <li key={edition.id}>
                    <p>
                      {formatDateRange(edition.startDate, edition.endDate)} ·{" "}
                      {durationLabel(edition.days, edition.nights)} · {edition.remainingSpots} places
                    </p>
                    <ul className="mt-1 text-muted">
                      {edition.pricingOptions.map((option) => (
                        <li key={option.id}>
                          {option.name}: {formatMoney(option.priceAmount, option.currency)}{" "}
                          {option.priceBasis === "PER_ROOM" ? "per room" : "per person"}
                        </li>
                      ))}
                    </ul>
                  </li>
                ))
              ) : (
                <li>No requestable dates remain.</li>
              )}
            </ul>
          </div>
          <div className="rounded-3xl bg-card p-6 ring-1 ring-line">
            <p className="text-xs uppercase tracking-[0.16em] text-orange">Organizer</p>
            <div className="mt-3 flex gap-3">
              {organizerLogo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={organizerLogo} alt="" className="h-14 w-14 rounded-2xl object-cover" />
              ) : (
                <div className="h-14 w-14 rounded-2xl bg-peach" />
              )}
              <div>
                <p className="font-display text-xl text-fuchsia">{retreat.organizer.displayName}</p>
                <p className="text-sm text-muted">{retreat.organizer.locationLabel || "Tamraght, Morocco"}</p>
              </div>
            </div>
            {retreat.organizer.bio ? (
              <p className="mt-3 line-clamp-4 text-sm text-muted">{retreat.organizer.bio}</p>
            ) : null}
            <Link href={`/organizers/${retreat.organizer.slug}`} className="mt-3 inline-block text-sm text-fuchsia underline">
              View organizer profile
            </Link>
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
          {retreat.exclusions.length ? (
            <div className="rounded-3xl bg-card p-6 ring-1 ring-line">
              <h2 className="font-display text-xl text-fuchsia">Not included</h2>
              <ul className="mt-3 space-y-1 text-sm">
                {retreat.exclusions.map((item) => (
                  <li key={item.id}>{item.label}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </aside>
      </div>
    </Container>
  );
}
