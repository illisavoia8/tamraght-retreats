import { Link } from "@/i18n/navigation";
import { formatDateRange, lowestPrice } from "@/lib/format";
import { formatMoney } from "@/lib/utils";
import { publicImageSrc } from "@/lib/uploads";
import { ButtonLink } from "@/components/ui/button";
import { FavoriteHeart } from "@/components/retreats/favorite-heart";

type CardRetreat = {
  id: string;
  slug: string;
  title: string;
  shortDescription: string | null;
  locationLabel: string;
  organizer: { displayName: string; slug?: string };
  images: Array<{ storageKey: string; role: string }>;
  editions: Array<{
    startDate: Date;
    endDate: Date;
    remainingSpots: number | null;
    pricingOptions: Array<{ priceAmount: number; currency: string; priceBasis?: string }>;
  }>;
};

export function RetreatCard({
  retreat,
  showFavorite = false,
  saved = false,
}: {
  retreat: CardRetreat;
  showFavorite?: boolean;
  saved?: boolean;
}) {
  const cover = retreat.images.find((image) => image.role === "COVER") ?? retreat.images[0];
  const next = retreat.editions[0];
  const price = lowestPrice(retreat.editions);

  return (
    <article className="flex flex-col overflow-hidden rounded-3xl bg-card shadow-sm ring-1 ring-line transition hover:-translate-y-0.5">
      <div className="relative">
        <Link href={`/retreats/${retreat.slug}`} className="block">
          <div className="aspect-[16/10] bg-peach">
            {cover ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={publicImageSrc(cover.storageKey)}
                alt=""
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full items-end p-5 text-sm text-ink">{retreat.locationLabel}</div>
            )}
          </div>
        </Link>
        {showFavorite ? <FavoriteHeart retreatId={retreat.id} saved={saved} /> : null}
      </div>
      <Link href={`/retreats/${retreat.slug}`} className="flex flex-1 flex-col">
        <div className="flex flex-1 flex-col gap-2 p-5 pb-2">
          <p className="text-xs uppercase tracking-[0.14em] text-orange">{retreat.organizer.displayName}</p>
          <h3 className="font-display text-2xl text-fuchsia">{retreat.title}</h3>
          <p className="line-clamp-2 text-sm text-muted">{retreat.shortDescription}</p>
          <div className="mt-auto flex items-end justify-between pt-3 text-sm">
            <span className="text-muted">
              {next ? formatDateRange(next.startDate, next.endDate) : "Dates to be announced"}
            </span>
            <span className="font-semibold text-fuchsia">
              {price ? `from ${formatMoney(price.amount, price.currency)}` : "Price on request"}
            </span>
          </div>
        </div>
      </Link>
      <div className="px-5 pb-5">
        <ButtonLink href={`/retreats/${retreat.slug}/request`} variant="primary">
          Request this retreat
        </ButtonLink>
      </div>
    </article>
  );
}
