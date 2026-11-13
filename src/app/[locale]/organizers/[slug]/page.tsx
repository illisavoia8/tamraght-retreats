import { notFound } from "next/navigation";
import { Container } from "@/components/ui/container";
import { RetreatCard } from "@/components/retreats/retreat-card";
import { prisma } from "@/lib/db";
import { listedWhere } from "@/lib/catalogue";
import { welfareBadgeVisible } from "@/lib/animal-welfare";
import { publicImageSrc } from "@/lib/uploads";

export const metadata = { robots: { index: false, follow: false } };

export default async function OrganizerPublicPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const organizer = await prisma.organizerProfile.findUnique({
    where: { slug },
    include: {
      images: { orderBy: { sortOrder: "asc" } },
      retreats: {
        where: listedWhere(),
        include: {
          organizer: true,
          images: true,
          editions: {
            orderBy: { startDate: "asc" },
            include: { pricingOptions: true },
          },
          reviews: { where: { publishedAt: { not: null } } },
        },
      },
    },
  });
  if (!organizer || organizer.status !== "APPROVED") notFound();
  const logo = organizer.images.find((image) => image.role === "LOGO" || image.role === "PROFILE");
  const cover = organizer.images.find((image) => image.role === "COVER" || image.role === "HERO");
  const gallery = organizer.images.filter(
    (image) => image.role === "GALLERY" && image.id !== cover?.id && image.id !== logo?.id,
  );
  const reviews = organizer.retreats.flatMap((retreat) =>
    retreat.reviews.map((review) => ({ ...review, retreatTitle: retreat.title })),
  );

  return (
    <Container className="py-12">
      {cover ? (
        <div className="mb-8 overflow-hidden rounded-[2rem] bg-peach">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={publicImageSrc(cover.storageKey)} alt="" className="aspect-[16/5] w-full object-cover" />
        </div>
      ) : null}
      <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr]">
        <div>
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={publicImageSrc(logo.storageKey)} alt="" className="mb-6 h-24 w-24 rounded-2xl object-cover" />
          ) : null}
          <p className="text-xs uppercase tracking-[0.16em] text-orange">Organizer</p>
          <h1 className="mt-2 font-display text-4xl text-fuchsia">{organizer.displayName}</h1>
          <p className="mt-2 text-sm text-muted">{organizer.locationLabel || "Tamraght, Morocco"}</p>
          {welfareBadgeVisible(organizer.animalWelfareStatus) ? (
            <p className="mt-3 inline-flex rounded-full bg-orange px-3 py-1 text-xs font-semibold uppercase">
              Animal-welfare reviewed
            </p>
          ) : null}
          <p className="mt-4 text-muted">{organizer.bio}</p>
          <ul className="mt-6 space-y-1 text-sm">
            {organizer.website ? <li>Website: {organizer.website}</li> : null}
            {organizer.instagram ? <li>Instagram: {organizer.instagram}</li> : null}
            {organizer.facebook ? <li>Facebook: {organizer.facebook}</li> : null}
            <li>Verification: {organizer.status.replaceAll("_", " ").toLowerCase()}</li>
          </ul>
        </div>
        {gallery.length ? (
          <div className="grid grid-cols-2 gap-3">
            {gallery.map((image) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={image.id}
                src={publicImageSrc(image.storageKey)}
                alt=""
                className="aspect-[4/3] w-full rounded-3xl object-cover"
              />
            ))}
          </div>
        ) : (
          <div className="rounded-[2rem] bg-peach p-8 text-muted">Photos appear here after the organizer uploads a gallery.</div>
        )}
      </div>
      <section className="mt-12 space-y-6">
        <h2 className="font-display text-3xl text-fuchsia">Associated retreats</h2>
        {organizer.retreats.length ? (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {organizer.retreats.map((retreat) => (
              <RetreatCard key={retreat.id} retreat={retreat} />
            ))}
          </div>
        ) : (
          <p className="text-muted">No published retreats yet.</p>
        )}
      </section>
      <section className="mt-12 space-y-4">
        <h2 className="font-display text-3xl text-fuchsia">Reviews</h2>
        {reviews.length ? (
          <ul className="space-y-4">
            {reviews.map((review) => (
              <li key={review.id} className="rounded-3xl bg-warm p-5">
                <p className="text-sm text-orange">
                  {review.overall}/5 · {review.retreatTitle}
                </p>
                {review.body ? <p className="mt-2 text-sm">{review.body}</p> : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted">No published reviews yet.</p>
        )}
      </section>
    </Container>
  );
}
