import { prisma } from "@/lib/db";

export const retreatPublicInclude = {
  category: true,
  categories: true,
  organizer: { include: { images: { orderBy: { sortOrder: "asc" as const } } } },
  images: { orderBy: { sortOrder: "asc" as const } },
  inclusions: true,
  exclusions: true,
  programDays: {
    orderBy: { dayNumber: "asc" as const },
    include: { activities: { orderBy: { sortOrder: "asc" as const } } },
  },
  faqs: { orderBy: { sortOrder: "asc" as const } },
  highlights: { orderBy: { sortOrder: "asc" as const } },
  rooms: { orderBy: { sortOrder: "asc" as const } },
  meals: { orderBy: { sortOrder: "asc" as const } },
  teachers: { orderBy: { sortOrder: "asc" as const } },
  extras: { orderBy: { sortOrder: "asc" as const } },
  documents: true,
  cancellationPolicy: true,
  editions: {
    orderBy: { startDate: "asc" as const },
    include: { pricingOptions: { orderBy: { sortOrder: "asc" as const } } },
  },
  reviews: { where: { publishedAt: { not: null } } },
};

export async function loadRetreat(id: string) {
  return prisma.retreat.findUnique({
    where: { id },
    include: retreatPublicInclude,
  });
}

export async function loadRetreatBySlug(slug: string) {
  return prisma.retreat.findUnique({
    where: { slug },
    include: retreatPublicInclude,
  });
}

export async function buildLiveSnapshot(retreatId: string) {
  const retreat = await loadRetreat(retreatId);
  if (!retreat) {
    return null;
  }
  const prices = retreat.editions.flatMap((edition) =>
    edition.pricingOptions.map((option) => option.priceAmount),
  );
  const durations = retreat.editions.map((edition) => edition.days);
  return {
    snapshot: JSON.parse(JSON.stringify(retreat)) as unknown,
    pub: {
      pubCategoryId: retreat.categoryId,
      pubMinPriceCents: prices.length ? Math.min(...prices) : null,
      pubDurationDays: durations.length ? Math.min(...durations) : null,
      pubLevel: retreat.level,
      pubLanguages: retreat.languages,
      pubMealPlan: retreat.mealPlan,
      pubRoomStyle: retreat.roomStyle,
      pubTransferIncluded: retreat.transferIncluded,
      pubCancellationType: retreat.cancellationType,
    },
  };
}

export async function publishRetreat(retreatId: string, actorId: string, listPublicly = false) {
  const built = await buildLiveSnapshot(retreatId);
  if (!built) {
    throw new Error("Retreat not found");
  }
  return prisma.retreat.update({
    where: { id: retreatId },
    data: {
      status: "PUBLISHED",
      editorialApproved: true,
      isListed: listPublicly,
      publishedAt: new Date(),
      reviewedAt: new Date(),
      reviewedById: actorId,
      liveSnapshot: built.snapshot as object,
      ...built.pub,
    },
  });
}

export async function syncListingVisibility(retreatId: string) {
  const { listingAllowsPublic } = await import("@/lib/payments/listing-fees");
  const allowed = await listingAllowsPublic(retreatId);
  return prisma.retreat.update({
    where: { id: retreatId },
    data: { isListed: allowed },
  });
}
