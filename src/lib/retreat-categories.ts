import { prisma } from "@/lib/db";
import { sanitizeOptional } from "@/lib/sanitize";
import { HOME_CATEGORY_CUBES, OFFICIAL_CATEGORY_SLUGS } from "@/lib/home-categories";

export function parseCategoryIds(formData: FormData) {
  const ids = formData
    .getAll("categoryIds")
    .map((value) => sanitizeOptional(value, 40))
    .filter((value): value is string => Boolean(value));
  return [...new Set(ids)];
}

export async function loadOfficialCategories() {
  const rows = await prisma.retreatCategory.findMany({
    where: { slug: { in: [...OFFICIAL_CATEGORY_SLUGS] }, isActive: true },
  });
  const bySlug = new Map(rows.map((row) => [row.slug, row]));
  return HOME_CATEGORY_CUBES.map((cube) => bySlug.get(cube.slug)).filter(
    (row): row is NonNullable<typeof row> => Boolean(row),
  );
}

export async function loadPickerCategories(
  assigned: Array<{ id: string; slug: string; name: string; isActive: boolean; sortOrder: number }>,
) {
  const official = await loadOfficialCategories();
  const officialIds = new Set(official.map((row) => row.id));
  const extras = assigned.filter((row) => !officialIds.has(row.id));
  return [...official, ...extras];
}

export async function setRetreatCategories(
  retreatId: string,
  categoryIds: string[],
  options: { preserveNonOfficial?: boolean } = {},
) {
  const uniqueIds = [...new Set(categoryIds)];
  if (!uniqueIds.length) {
    return { error: "Select at least one category." };
  }

  const selected = await prisma.retreatCategory.findMany({
    where: { id: { in: uniqueIds } },
    select: { id: true, slug: true },
  });
  if (!selected.length) {
    return { error: "Select at least one category." };
  }

  const official = await prisma.retreatCategory.findMany({
    where: { slug: { in: [...OFFICIAL_CATEGORY_SLUGS] } },
    select: { id: true },
  });
  const officialIds = new Set(official.map((row) => row.id));
  let nextIds = selected.map((row) => row.id);

  if (options.preserveNonOfficial) {
    const current = await prisma.retreat.findUnique({
      where: { id: retreatId },
      select: { categories: { select: { id: true } } },
    });
    const extras = (current?.categories ?? []).map((row) => row.id).filter((id) => !officialIds.has(id));
    nextIds = [...new Set([...nextIds, ...extras])];
  }

  const primaryId = nextIds.find((id) => officialIds.has(id)) ?? nextIds[0] ?? null;

  await prisma.retreat.update({
    where: { id: retreatId },
    data: {
      categoryId: primaryId,
      categories: { set: nextIds.map((id) => ({ id })) },
    },
  });

  return { ok: true as const };
}
