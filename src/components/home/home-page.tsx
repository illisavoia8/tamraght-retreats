import { getTranslations } from "next-intl/server";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { NewsletterForm } from "@/components/home/newsletter-form";
import { SearchPanel } from "@/components/home/search-panel";
import { RetreatCard } from "@/components/retreats/retreat-card";
import { Link } from "@/i18n/navigation";
import { prisma } from "@/lib/db";
import { listedWhere } from "@/lib/catalogue";
import { syncExpiredAvailability } from "@/lib/availability";

const fallbackCategories = [
  { slug: "surf", name: "Surf Retreats" },
  { slug: "yoga", name: "Yoga Retreats" },
  { slug: "wellness", name: "Wellness Retreats" },
  { slug: "fitness", name: "Fitness Retreats" },
  { slug: "womens", name: "Women's Retreats" },
  { slug: "creative", name: "Creative Retreats" },
  { slug: "skate", name: "Skate Retreats" },
  { slug: "culture", name: "Culture Retreats" },
];

export async function HomePage() {
  const t = await getTranslations();
  let categories = fallbackCategories;
  let featured: Awaited<ReturnType<typeof loadFeatured>> = [];
  let upcoming: Awaited<ReturnType<typeof loadFeatured>> = [];

  try {
    const rows = await prisma.retreatCategory.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
      take: 10,
    });
    if (rows.length) categories = rows;
    featured = await loadFeatured(true);
    upcoming = featured.length ? featured : await loadFeatured(false);
  } catch {
    // Public homepage still renders if the database is not running yet.
  }

  return (
    <>
      <section className="relative overflow-hidden bg-fuchsia text-white">
        <Container className="relative grid gap-10 py-16 sm:py-24 lg:grid-cols-[1.1fr_0.9fr] lg:items-end">
          <div className="max-w-xl space-y-6">
            <p className="text-xs uppercase tracking-[0.22em] text-peach-light">
              Tamraght · Atlantic Morocco
            </p>
            <h1 className="font-display text-4xl leading-[1.1] sm:text-6xl">{t("hero.title")}</h1>
            <p className="max-w-md text-base leading-7 text-white/90 sm:text-lg">
              {t("hero.subtitle")}
            </p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <ButtonLink href="/retreats" variant="accent">
                {t("hero.primary")}
              </ButtonLink>
              <ButtonLink href="/become-an-organizer" variant="inverse">
                {t("hero.secondary")}
              </ButtonLink>
            </div>
          </div>
          <SearchPanel categories={categories} />
        </Container>
      </section>

      <section className="py-16 sm:py-20">
        <Container className="space-y-6">
          <Header eyebrow={t("featured.eyebrow")} title={t("featured.title")} />
          {featured.length ? (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {featured.map((retreat) => (
                <RetreatCard key={retreat.id} retreat={retreat} />
              ))}
            </div>
          ) : (
            <EmptyPanel>{t("featured.empty")}</EmptyPanel>
          )}
        </Container>
      </section>

      <section id="categories" className="bg-peach py-16 sm:py-20">
        <Container className="space-y-8">
          <Header eyebrow={t("categories.eyebrow")} title={t("categories.title")} />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {categories.map((category) => (
              <Link
                key={category.slug}
                href={`/retreats?type=${category.slug}`}
                className="rounded-3xl bg-card px-5 py-6 text-fuchsia shadow-sm transition hover:-translate-y-0.5"
              >
                <span className="font-display text-xl">{category.name.replace(" Retreats", "")}</span>
                <span className="mt-2 block text-sm text-muted">Tamraght</span>
              </Link>
            ))}
          </div>
        </Container>
      </section>

      <section className="bg-peach-light py-16 sm:py-20">
        <Container className="grid gap-8 lg:grid-cols-2 lg:items-center">
          <div className="flex aspect-[4/3] flex-col justify-end rounded-[2rem] bg-peach p-8">
            <p className="text-xs uppercase tracking-[0.18em] text-orange">{t("why.eyebrow")}</p>
            <p className="mt-3 font-display text-3xl text-fuchsia">{t("why.title")}</p>
          </div>
          <p className="max-w-lg text-lg leading-8 text-muted">{t("why.body")}</p>
        </Container>
      </section>

      <section id="how-it-works" className="bg-peach py-16 sm:py-20">
        <Container className="space-y-10">
          <Header eyebrow={t("how.eyebrow")} title={t("how.title")} />
          <div className="grid gap-6 md:grid-cols-3">
            {(["0", "1", "2"] as const).map((index) => (
              <article key={index} className="rounded-3xl bg-card p-6 shadow-sm">
                <p className="font-extrabold text-orange">0{Number(index) + 1}</p>
                <h3 className="mt-3 font-display text-2xl text-fuchsia">
                  {t(`how.steps.${index}.title`)}
                </h3>
                <p className="mt-3 text-sm leading-6 text-muted">{t(`how.steps.${index}.body`)}</p>
              </article>
            ))}
          </div>
        </Container>
      </section>

      <section className="bg-fuchsia py-16 text-white sm:py-20">
        <Container className="max-w-3xl space-y-5">
          <p className="text-xs uppercase tracking-[0.18em] text-peach-light">{t("organizers.eyebrow")}</p>
          <h2 className="font-display text-4xl text-white">{t("organizers.title")}</h2>
          <p className="text-base leading-7 text-white/90">{t("organizers.body")}</p>
          <ButtonLink href="/become-an-organizer" variant="accent">
            {t("organizers.cta")}
          </ButtonLink>
        </Container>
      </section>

      <section className="py-16 sm:py-20">
        <Container className="space-y-6">
          <Header eyebrow={t("upcoming.eyebrow")} title={t("upcoming.title")} />
          {upcoming.length ? (
            <div className="grid gap-6 md:grid-cols-2">
              {upcoming.slice(0, 2).map((retreat) => (
                <RetreatCard key={retreat.id} retreat={retreat} />
              ))}
            </div>
          ) : (
            <EmptyPanel>{t("upcoming.empty")}</EmptyPanel>
          )}
        </Container>
      </section>

      <section className="bg-peach py-16 sm:py-20">
        <Container className="space-y-8">
          <Header eyebrow={t("trust.eyebrow")} title={t("trust.title")} />
          <div className="grid gap-5 md:grid-cols-3">
            {(["0", "1", "2"] as const).map((index) => (
              <article key={index} className="rounded-3xl bg-card p-6 shadow-sm">
                <h3 className="font-display text-2xl text-fuchsia">
                  {t(`trust.items.${index}.title`)}
                </h3>
                <p className="mt-3 text-sm leading-6 text-muted">
                  {t(`trust.items.${index}.body`)}
                </p>
              </article>
            ))}
          </div>
        </Container>
      </section>

      <section className="bg-peach-light py-16 sm:py-20">
        <Container className="max-w-2xl space-y-4">
          <h2 className="font-display text-3xl text-fuchsia">{t("newsletter.title")}</h2>
          <p className="text-muted">{t("newsletter.body")}</p>
          <NewsletterForm />
        </Container>
      </section>
    </>
  );
}

async function loadFeatured(featuredOnly: boolean) {
  await syncExpiredAvailability();
  return prisma.retreat.findMany({
    where: { ...listedWhere(), ...(featuredOnly ? { isFeatured: true } : {}) },
    take: 3,
    orderBy: [{ isFeatured: "desc" }, { publishedAt: "desc" }],
    include: {
      organizer: true,
      images: true,
      editions: {
        where: { status: "SCHEDULED", availability: "AVAILABLE" },
        orderBy: { startDate: "asc" },
        include: { pricingOptions: true },
      },
    },
  });
}

function Header({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <div className="max-w-xl space-y-2">
      <p className="text-xs uppercase tracking-[0.18em] text-orange">{eyebrow}</p>
      <h2 className="font-display text-3xl text-fuchsia sm:text-4xl">{title}</h2>
    </div>
  );
}

function EmptyPanel({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-[2rem] border border-dashed border-line bg-card px-6 py-14 text-center text-muted">
      {children}
    </div>
  );
}
