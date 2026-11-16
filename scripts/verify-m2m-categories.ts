import { PrismaClient } from "@prisma/client";
import { HOME_CATEGORY_CUBES, OFFICIAL_CATEGORY_SLUGS } from "../src/lib/home-categories";

const prisma = new PrismaClient();
const base = process.env.NEXT_PUBLIC_SITE_URL || "http://127.0.0.1:3000";

type Check = { name: string; ok: boolean; detail: string };
const checks: Check[] = [];

function record(name: string, ok: boolean, detail: string) {
  checks.push({ name, ok, detail });
  console.info(`${ok ? "PASS" : "FAIL"}  ${name}  ${detail}`);
}

function htmlHas(html: string, text: string) {
  return (
    html.includes(text) ||
    html.includes(text.replaceAll("&", "&amp;")) ||
    html.includes(text.replaceAll("'", "&#x27;")) ||
    html.includes(text.replaceAll("'", "&apos;"))
  );
}

async function fetchPath(path: string) {
  let lastError: unknown;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      return await fetch(`${base}${path}`, { redirect: "manual" });
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, 1500 * (attempt + 1)));
    }
  }
  throw lastError;
}

async function main() {
  await prisma.retreat.deleteMany({ where: { slug: { startsWith: "m2m-test-" } } });
  const home = await fetchPath("/");
  const homeHtml = await home.text();
  record("localhost-home", home.status === 200, `status ${home.status}`);
  record(
    "homepage-8-cubes",
    home.status === 200 && HOME_CATEGORY_CUBES.every((cube) => htmlHas(homeHtml, cube.name)),
    "homepage cubes match official 8",
  );

  const catalog = await fetchPath("/retreats");
  const catalogHtml = await catalog.text();
  record("catalog-homepage-listings", catalog.status === 200, `status ${catalog.status}`);
  record("catalog-all-types", catalogHtml.includes("All types"), "All types option present");
  record(
    "catalog-only-official-types",
    HOME_CATEGORY_CUBES.every((cube) => catalogHtml.includes(`value="${cube.slug}"`)) &&
      (catalogHtml.includes("Surf &amp; Yoga") || catalogHtml.includes("Surf & Yoga")) &&
      !catalogHtml.includes('value="skate"') &&
      !catalogHtml.includes('value="culture"') &&
      !catalogHtml.includes("Yoga Retreats") &&
      !catalogHtml.includes("Skate Retreats") &&
      !catalogHtml.includes("Culture Retreats"),
    "8 official Type options only",
  );

  const official = await prisma.retreatCategory.findMany({
    where: { slug: { in: [...OFFICIAL_CATEGORY_SLUGS] } },
  });
  record(
    "official-8-rows",
    official.length === 8 && HOME_CATEGORY_CUBES.every((cube) => official.some((row) => row.slug === cube.slug && row.name === cube.name)),
    official.map((row) => `${row.slug}=${row.name}`).join(", "),
  );

  const yogaListing = await prisma.retreat.findUnique({
    where: { slug: "atlantic-yoga-week" },
    include: { categories: true, category: true },
  });
  record(
    "yoga-listing-kept",
    Boolean(yogaListing?.isListed && yogaListing.categories.some((row) => row.slug === "yoga")),
    `listed=${yogaListing?.isListed} cats=${yogaListing?.categories.map((row) => row.slug).join(",") || "none"}`,
  );

  const missingJoin = await prisma.retreat.count({
    where: { categoryId: { not: null }, categories: { none: {} } },
  });
  record("backfill-no-orphans", missingJoin === 0, `retreats with categoryId but no join rows: ${missingJoin}`);

  const skateListing = await prisma.retreat.findUnique({
    where: { slug: "demo-tamraght-skate-week" },
    include: { categories: true, category: true },
  });
  record(
    "skate-remapped-keep-tag",
    Boolean(
      skateListing &&
        skateListing.categories.some((row) => row.slug === "fitness") &&
        skateListing.categories.some((row) => row.slug === "skate") &&
        skateListing.category?.slug === "fitness",
    ),
    `primary=${skateListing?.category?.slug ?? "none"} cats=${skateListing?.categories.map((row) => row.slug).join(",") || "none"}`,
  );

  const cultureListing = await prisma.retreat.findUnique({
    where: { slug: "demo-tamraght-culture-days" },
    include: { categories: true, category: true },
  });
  record(
    "culture-remapped-keep-tag",
    Boolean(
      cultureListing &&
        cultureListing.categories.some((row) => row.slug === "creative") &&
        cultureListing.categories.some((row) => row.slug === "culture") &&
        cultureListing.category?.slug === "creative",
    ),
    `primary=${cultureListing?.category?.slug ?? "none"} cats=${cultureListing?.categories.map((row) => row.slug).join(",") || "none"}`,
  );

  const organizer = await prisma.organizerProfile.findFirst({
    where: { status: "APPROVED" },
    select: { id: true },
  });
  if (!organizer) throw new Error("No approved organizer");
  const surf = official.find((row) => row.slug === "surf");
  const yoga = official.find((row) => row.slug === "yoga");
  const surfYoga = official.find((row) => row.slug === "surf-yoga");
  const wellness = official.find((row) => row.slug === "wellness");
  if (!surf || !yoga || !surfYoga || !wellness) throw new Error("Official categories missing");

  const oneCat = await prisma.retreat.create({
    data: {
      organizerId: organizer.id,
      title: "M2M TEST one category",
      slug: `m2m-test-one-${Date.now()}`,
      status: "PUBLISHED",
      isListed: true,
      editorialApproved: true,
      isDemo: true,
      bookingMode: "REQUEST",
      categoryId: wellness.id,
      categories: { connect: [{ id: wellness.id }] },
      editions: {
        create: {
          startDate: new Date(Date.UTC(2027, 2, 1)),
          endDate: new Date(Date.UTC(2027, 2, 6)),
          days: 6,
          nights: 5,
          totalSpots: 8,
          remainingSpots: 8,
          status: "SCHEDULED",
          availability: "AVAILABLE",
          pricingOptions: {
            create: { name: "Shared", occupancy: 2, priceAmount: 90000, currency: "EUR", spots: 8, remainingSpots: 8 },
          },
        },
      },
    },
    include: { categories: true },
  });
  record("create-one-category", oneCat.categories.map((row) => row.slug).join(",") === "wellness", oneCat.categories.map((row) => row.slug).join(","));

  const multi = await prisma.retreat.create({
    data: {
      organizerId: organizer.id,
      title: "M2M TEST surf+yoga",
      slug: `m2m-test-multi-${Date.now()}`,
      status: "PUBLISHED",
      isListed: true,
      editorialApproved: true,
      isDemo: true,
      bookingMode: "REQUEST",
      categoryId: surf.id,
      categories: { connect: [{ id: surf.id }, { id: yoga.id }] },
      languages: ["English"],
      editions: {
        create: {
          startDate: new Date(Date.UTC(2027, 3, 1)),
          endDate: new Date(Date.UTC(2027, 3, 7)),
          days: 7,
          nights: 6,
          totalSpots: 10,
          remainingSpots: 10,
          status: "SCHEDULED",
          availability: "AVAILABLE",
          pricingOptions: {
            create: { name: "Shared", occupancy: 2, priceAmount: 110000, currency: "EUR", spots: 10, remainingSpots: 10 },
          },
        },
      },
    },
    include: { categories: true },
  });
  record(
    "create-multi-categories",
    multi.categories.some((row) => row.slug === "surf") &&
      multi.categories.some((row) => row.slug === "yoga") &&
      !multi.categories.some((row) => row.slug === "surf-yoga"),
    multi.categories.map((row) => row.slug).join(","),
  );

  const hostEdit = await prisma.retreat.update({
    where: { id: oneCat.id },
    data: { categories: { set: [{ id: fitnessId(official) }, { id: wellness.id }] }, categoryId: fitnessId(official) },
    include: { categories: true },
  });
  record(
    "host-edit-persist",
    hostEdit.categories.some((row) => row.slug === "fitness") && hostEdit.categories.some((row) => row.slug === "wellness"),
    hostEdit.categories.map((row) => row.slug).join(","),
  );

  const adminEdit = await prisma.retreat.update({
    where: { id: oneCat.id },
    data: { categories: { set: [{ id: wellness.id }] }, categoryId: wellness.id },
    include: { categories: true },
  });
  record("admin-edit-persist", adminEdit.categories.map((row) => row.slug).join(",") === "wellness", adminEdit.categories.map((row) => row.slug).join(","));

  const persisted = await prisma.retreat.findUnique({
    where: { id: oneCat.id },
    include: { categories: true },
  });
  record("db-persist", persisted?.categories.length === 1 && persisted.categories[0]?.slug === "wellness", JSON.stringify(persisted?.categories.map((row) => row.slug)));

  for (const cube of HOME_CATEGORY_CUBES) {
    const response = await fetchPath(`/retreats?type=${cube.slug}`);
    const html = await response.text();
    const listed = await prisma.retreat.count({
      where: {
        isListed: true,
        editorialApproved: true,
        status: "PUBLISHED",
        categories: { some: { slug: cube.slug } },
      },
    });
    const showsYoga = html.includes("Atlantic Yoga Week");
    const expectedYoga = cube.slug === "yoga";
    record(
      `search-${cube.slug}`,
      response.status === 200 && (listed === 0 || html.includes("published")) && showsYoga === expectedYoga,
      `status ${response.status} listed=${listed} yogaVisible=${showsYoga}`,
    );
  }

  const combo = await fetchPath("/retreats?type=yoga&language=English");
  const comboHtml = await combo.text();
  record(
    "combo-yoga-english",
    combo.status === 200 && comboHtml.includes("Atlantic Yoga Week"),
    `status ${combo.status}`,
  );

  const surfResults = await fetchPath("/retreats?type=surf");
  const surfHtml = await surfResults.text();
  record(
    "surf-includes-explicit-multi-not-virtual",
    surfHtml.includes(multi.title) && !surfHtml.includes("Atlantic Yoga Week"),
    `multiInSurf=${surfHtml.includes(multi.title)}`,
  );

  const surfYogaResults = await fetchPath("/retreats?type=surf-yoga");
  const surfYogaHtml = await surfYogaResults.text();
  record(
    "surf-yoga-not-auto",
    surfYogaResults.status === 200 && !surfYogaHtml.includes(multi.title) && !surfYogaHtml.includes("Atlantic Yoga Week"),
    `status ${surfYogaResults.status}`,
  );

  const unpublished = await fetchPath("/retreats/demo-pending-surf-draft");
  record("unpublished-404", unpublished.status === 404, `status ${unpublished.status}`);

  await prisma.retreat.deleteMany({ where: { id: { in: [oneCat.id, multi.id] } } });
  record("cleanup-test-rows", true, "deleted additive test listings");

  const failed = checks.filter((item) => !item.ok);
  console.info(`\n${checks.length - failed.length}/${checks.length} checks passed`);
  if (failed.length) {
    console.error("Failures:", failed);
    process.exit(1);
  }
}

function fitnessId(official: Array<{ slug: string; id: string }>) {
  const row = official.find((item) => item.slug === "fitness");
  if (!row) throw new Error("fitness missing");
  return row.id;
}

main()
  .catch(async (error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
