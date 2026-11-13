import { getTranslations } from "next-intl/server";
import { Container } from "@/components/ui/container";
import { RetreatCard } from "@/components/retreats/retreat-card";
import { FilterForm } from "@/components/retreats/filters";
import {
  catalogueQuery,
  hasActiveFilters,
  publishedCategories,
  publishedDestinations,
  searchRetreats,
} from "@/lib/catalogue";
import { Link } from "@/i18n/navigation";

export async function generateMetadata() {
  const t = await getTranslations("retreats");
  return { title: t("title"), robots: { index: false, follow: false } };
}

export default async function RetreatsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const t = await getTranslations("retreats");
  const filters = await searchParams;
  const catalogueFilters = {
    type: filters.type || filters.category,
    category: filters.category,
    destination: filters.destination,
    month: filters.month,
    start: filters.start,
    end: filters.end,
    guests: filters.guests,
    priceMin: filters.priceMin,
    priceMax: filters.priceMax,
    durationMin: filters.durationMin,
    durationMax: filters.durationMax,
    language: filters.language,
    sort: filters.sort,
    page: filters.page,
  };

  let result: Awaited<ReturnType<typeof searchRetreats>> | null = null;
  let categories: Awaited<ReturnType<typeof publishedCategories>> = [];
  let destinations: string[] = [];
  let errorMessage: string | null = null;
  try {
    const [search, cats, dests] = await Promise.all([
      searchRetreats(catalogueFilters),
      publishedCategories(),
      publishedDestinations(),
    ]);
    result = search;
    categories = cats;
    destinations = dests;
  } catch {
    errorMessage = "The catalogue could not be loaded. Try again in a moment.";
  }

  const query = catalogueQuery(catalogueFilters);
  const queryString = query.toString();

  return (
    <Container className="py-12 sm:py-16">
      <p className="text-xs uppercase tracking-[0.18em] text-orange">Catalogue</p>
      <h1 className="mt-2 font-display text-4xl text-fuchsia">{t("title")}</h1>
      <p className="mt-3 max-w-2xl text-muted">
        {result ? `${result.total} published ${result.total === 1 ? "retreat" : "retreats"}.` : null}{" "}
        Only approved and published listings appear. Filters stay in the URL when you open a retreat.
      </p>

      <div className="mt-8 grid gap-8 lg:grid-cols-[16rem_1fr]">
        <FilterForm
          filters={catalogueFilters}
          categories={categories}
          destinations={destinations}
          variant="sidebar"
        />
        <div>
          <FilterForm
            filters={catalogueFilters}
            categories={categories}
            destinations={destinations}
            variant="panel"
          />
          {hasActiveFilters(catalogueFilters) ? (
            <p className="mt-4 text-sm text-muted">
              Combined filters are on.{" "}
              <Link href="/retreats" className="text-fuchsia underline">
                Reset all
              </Link>
            </p>
          ) : null}

          {errorMessage ? (
            <p className="mt-10 rounded-3xl bg-warm px-6 py-12 text-center text-ink">{errorMessage}</p>
          ) : null}

          {!errorMessage && result && result.rows.length ? (
            <div className="mt-6 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
              {result.rows.map((retreat) => (
                <RetreatCard key={retreat.id} retreat={retreat} />
              ))}
            </div>
          ) : null}

          {!errorMessage && result && result.rows.length === 0 ? (
            <p className="mt-10 rounded-3xl bg-warm px-6 py-12 text-center text-ink">{t("empty")}</p>
          ) : null}

          {result && result.pageCount > 1 ? (
            <div className="mt-8 flex gap-3">
              {result.page > 1 ? (
                <Link
                  href={`/retreats?${new URLSearchParams({ ...Object.fromEntries(query), page: String(result.page - 1) })}`}
                  className="text-fuchsia underline"
                >
                  Previous
                </Link>
              ) : null}
              {result.page < result.pageCount ? (
                <Link
                  href={`/retreats?${new URLSearchParams({ ...Object.fromEntries(query), page: String(result.page + 1) })}`}
                  className="text-fuchsia underline"
                >
                  Next
                </Link>
              ) : null}
            </div>
          ) : null}
          {queryString ? <span className="sr-only">Active query {queryString}</span> : null}
        </div>
      </div>
    </Container>
  );
}
