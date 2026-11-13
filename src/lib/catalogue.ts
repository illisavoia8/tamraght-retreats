import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { availableEditionWhere, syncExpiredAvailability } from "@/lib/availability";
import { languageAliases } from "@/lib/languages";
import { isSurfYogaType } from "@/lib/home-categories";

export type CatalogueFilters = {
  type?: string;
  category?: string;
  destination?: string;
  month?: string;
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
    filters.type ||
      filters.category ||
      filters.destination ||
      filters.month ||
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

export function catalogueQuery(filters: CatalogueFilters) {
  const params = new URLSearchParams();
  const keys: Array<keyof CatalogueFilters> = [
    "type",
    "category",
    "destination",
    "month",
    "start",
    "end",
    "guests",
    "priceMin",
    "priceMax",
    "durationMin",
    "durationMax",
    "language",
    "sort",
  ];
  for (const key of keys) {
    const value = filters[key];
    if (value && !(key === "guests" && value === "1")) params.set(key, value);
  }
  return params;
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

function practiceMatch(slug: string): Prisma.RetreatWhereInput {
  return {
    OR: [
      { category: { slug } },
      { amenities: { some: { amenity: { slug } } } },
      { title: { contains: slug, mode: "insensitive" } },
      { shortDescription: { contains: slug, mode: "insensitive" } },
    ],
  };
}

export function listedWhere(): Prisma.RetreatWhereInput {
  return {
    isListed: true,
    editorialApproved: true,
    status: "PUBLISHED",
    organizer: { status: "APPROVED" },
  };
}

export function isPubliclyListed(retreat: {
  isListed: boolean;
  editorialApproved: boolean;
  status: string;
  organizer?: { status: string } | null;
}) {
  return (
    retreat.isListed === true &&
    retreat.editorialApproved === true &&
    retreat.status === "PUBLISHED" &&
    (!retreat.organizer || retreat.organizer.status === "APPROVED")
  );
}

export async function findPublicRetreatBySlug(slug: string) {
  return prisma.retreat.findFirst({
    where: { slug, ...listedWhere() },
    select: { id: true, slug: true },
  });
}

export async function searchRetreats(filters: CatalogueFilters) {
  await syncExpiredAvailability();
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

  const type = filters.type || filters.category;
  if (isSurfYogaType(type)) {
    where.AND = [practiceMatch("surf"), practiceMatch("yoga")];
  } else if (type) {
    where.category = { slug: type, isActive: true };
  }
  if (filters.destination) {
    where.locationLabel = { contains: filters.destination, mode: "insensitive" };
  }
  if (filters.level) {
    where.level = filters.level as never;
  }
  if (filters.language) {
    where.languages = { hasSome: languageAliases(filters.language) };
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
    ...availableEditionWhere(),
  };
  const startDateFilter: Prisma.DateTimeFilter = { ...(editionFilter.startDate as Prisma.DateTimeFilter) };
  if (filters.month && /^\d{4}-\d{2}$/.test(filters.month)) {
    const [year, month] = filters.month.split("-").map(Number);
    startDateFilter.gte = new Date(Date.UTC(year, month - 1, 1));
    startDateFilter.lte = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));
  }
  if (start) {
    const currentMin = startDateFilter.gte ? new Date(startDateFilter.gte) : start;
    startDateFilter.gte = currentMin > start ? currentMin : start;
  }
  if (end) {
    editionFilter.endDate = { lte: end };
  }
  editionFilter.startDate = startDateFilter;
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
          where: availableEditionWhere(),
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

export async function publishedDestinations() {
  const rows = await prisma.retreat.findMany({
    where: listedWhere(),
    select: { locationLabel: true },
    distinct: ["locationLabel"],
    orderBy: { locationLabel: "asc" },
  });
  return rows.map((row) => row.locationLabel).filter(Boolean);
}
