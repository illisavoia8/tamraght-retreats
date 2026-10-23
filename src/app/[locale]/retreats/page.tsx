import { getTranslations } from "next-intl/server";
import { Container } from "@/components/ui/container";
import { RetreatCard } from "@/components/retreats/retreat-card";
import { publishedCategories, searchRetreats } from "@/lib/catalogue";
import { Link } from "@/i18n/navigation";

export async function generateMetadata() {
  const t = await getTranslations("retreats");
  return { title: t("title") };
}

export default async function RetreatsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const t = await getTranslations("retreats");
  const filters = await searchParams;
  const [{ rows, total, page, pageCount }, categories] = await Promise.all([
    searchRetreats({
      category: filters.type || filters.category,
      start: filters.start,
      guests: filters.guests,
      sort: filters.sort,
      page: filters.page,
    }),
    publishedCategories(),
  ]);

  return (
    <Container className="py-12 sm:py-16">
      <p className="text-xs uppercase tracking-[0.18em] text-orange">Catalogue</p>
      <h1 className="mt-2 font-display text-4xl text-fuchsia">{t("title")}</h1>
      <p className="mt-3 max-w-2xl text-muted">
        {total} listed {total === 1 ? "retreat" : "retreats"}. Filters use published data only.
      </p>

      <form className="mt-8 grid gap-3 rounded-3xl bg-peach p-4 sm:grid-cols-4">
        <select name="type" defaultValue={filters.type || ""} className="min-h-12 rounded-2xl bg-card px-3">
          <option value="">All types</option>
          {categories.map((category) => (
            <option key={category.slug} value={category.slug}>
              {category.name}
            </option>
          ))}
        </select>
        <input
          type="date"
          name="start"
          defaultValue={filters.start}
          className="min-h-12 rounded-2xl bg-card px-3"
        />
        <input
          type="number"
          name="guests"
          min={1}
          defaultValue={filters.guests || 1}
          className="min-h-12 rounded-2xl bg-card px-3"
        />
        <button className="min-h-12 rounded-full bg-fuchsia-deep text-white">Filter</button>
      </form>

      {rows.length ? (
        <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {rows.map((retreat) => (
            <RetreatCard key={retreat.id} retreat={retreat} />
          ))}
        </div>
      ) : (
        <p className="mt-10 rounded-3xl bg-warm px-6 py-12 text-center text-ink">{t("empty")}</p>
      )}

      {pageCount > 1 ? (
        <div className="mt-8 flex gap-3">
          {page > 1 ? (
            <Link href={`/retreats?page=${page - 1}`} className="text-fuchsia underline">
              Previous
            </Link>
          ) : null}
          {page < pageCount ? (
            <Link href={`/retreats?page=${page + 1}`} className="text-fuchsia underline">
              Next
            </Link>
          ) : null}
        </div>
      ) : null}
    </Container>
  );
}
