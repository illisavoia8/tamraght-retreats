import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";

export type CatalogueFilters = {
  category?: string;
  start?: string;
  end?: string;
  guests?: string;
  priceMin?: string;
  priceMax?: string;
  durationMin?: string;
  durationMax?: string;
  level?: string;
  language?: string;
  room?: string;
  meals?: string;
  transfer?: string;
  cancellation?: string;
  sort?: string;
  page?: string;
};

export const PAGE_SIZE = 9;

export function hasActiveFilters(filters: CatalogueFilters) {
  return Boolean(
    filters.category ||
      filters.start ||
      filters.end ||
      (filters.guests && Number(filters.guests) > 1) ||
      filters.priceMin ||
      filters.priceMax ||
      filters.durationMin ||
      filters.durationMax ||
      filters.level ||
      filters.language ||
      filters.room ||
      filters.meals ||
      filters.transfer ||
      filters.cancellation,
  );
}

function num(value?: string) {
  if (!value) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function date(value?: string) {
  if (!value) return undefined;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}

export function listedWhere(): Prisma.RetreatWhereInput {
  return {
    isListed: true,
    animalTourism: false,
    status: "PUBLISHED",
  };
}

export async function searchRetreats(filters: CatalogueFilters) {
  const page = Math.max(1, num(filters.page) ?? 1);
  const guests = num(filters.guests);
  const priceMin = num(filters.priceMin);
  const priceMax = num(filters.priceMax);
  const durationMin = num(filters.durationMin);
  const durationMax = num(filters.durationMax);
  const start = date(filters.start);
  const end = date(filters.end);

  const where: Prisma.RetreatWhereInput = {
    ...listedWhere(),
  };

  if (filters.category) {
    where.category = { slug: filters.category, isActive: true };
  }
  if (filters.level) {
    where.level = filters.level as never;
  }
  if (filters.language) {
    where.languages = { has: filters.language };
  }
  if (filters.room) {
    where.roomStyle = filters.room as never;
  }
  if (filters.meals) {
    where.mealPlan = filters.meals as never;
  }
  if (filters.transfer === "yes") where.transferIncluded = true;
  if (filters.transfer === "no") where.transferIncluded = false;
  if (filters.cancellation) {
    where.cancellationType = filters.cancellation as never;
  }

  const editionFilter: Prisma.RetreatEditionWhereInput = {
    status: "SCHEDULED",
  };
  if (start && end) {
    editionFilter.startDate = { gte: start };
    editionFilter.endDate = { lte: end };
  } else if (start) {
    editionFilter.startDate = { gte: start };
  } else if (end) {
    editionFilter.endDate = { lte: end };
  }
  if (durationMin || durationMax) {
    editionFilter.days = { gte: durationMin, lte: durationMax };
  }
  if (guests && guests > 1) {
    editionFilter.totalSpots = { gte: guests };
  }
  if (priceMin || priceMax) {
    editionFilter.pricingOptions = {
      some: {
        priceAmount: {
          gte: priceMin ? Math.round(priceMin * 100) : undefined,
          lte: priceMax ? Math.round(priceMax * 100) : undefined,
        },
      },
    };
  }

  where.editions = { some: editionFilter };

  const orderBy: Prisma.RetreatOrderByWithRelationInput[] =
    filters.sort === "price_asc"
      ? [{ pubMinPriceCents: "asc" }, { publishedAt: "desc" }]
      : filters.sort === "price_desc"
        ? [{ pubMinPriceCents: "desc" }, { publishedAt: "desc" }]
        : filters.sort === "duration"
          ? [{ pubDurationDays: "asc" }, { publishedAt: "desc" }]
          : filters.sort === "date"
            ? [{ publishedAt: "asc" }]
            : [{ isFeatured: "desc" }, { publishedAt: "desc" }];

  const [total, rows] = await Promise.all([
    prisma.retreat.count({ where }),
    prisma.retreat.findMany({
      where,
      orderBy,
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: {
        category: true,
        organizer: true,
        images: { orderBy: { sortOrder: "asc" } },
        inclusions: true,
        editions: {
          where: { status: "SCHEDULED" },
          orderBy: { startDate: "asc" },
          include: { pricingOptions: { orderBy: { sortOrder: "asc" } } },
        },
      },
    }),
  ]);

  return {
    total,
    page,
    pageCount: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    rows,
  };
}

export async function publishedCategories() {
  return prisma.retreatCategory.findMany({
    where: {
      isActive: true,
      retreats: { some: listedWhere() },
    },
    orderBy: { sortOrder: "asc" },
  });
}
