import { PrismaClient } from "@prisma/client";
import { randomBytes, randomUUID, scryptSync } from "crypto";

async function hashPassword(password: string) {
  try {
    const mod = await import("better-auth/crypto");
    if ("hashPassword" in mod && typeof mod.hashPassword === "function") {
      return mod.hashPassword(password);
    }
  } catch {
    // fall through
  }
  const salt = randomBytes(16).toString("hex");
  const key = scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${key}`;
}

const prisma = new PrismaClient();

const categories = [
  { slug: "surf", name: "Surf Retreats", sortOrder: 1 },
  { slug: "yoga", name: "Yoga Retreats", sortOrder: 2 },
  { slug: "wellness", name: "Wellness Retreats", sortOrder: 3 },
  { slug: "fitness", name: "Fitness Retreats", sortOrder: 4 },
  { slug: "womens", name: "Women's Retreats", sortOrder: 5 },
  { slug: "creative", name: "Creative Retreats", sortOrder: 6 },
  { slug: "spiritual", name: "Spiritual Retreats", sortOrder: 7 },
  { slug: "mindfulness", name: "Mindfulness Retreats", sortOrder: 8 },
  { slug: "adventure", name: "Adventure Retreats", sortOrder: 9 },
  { slug: "digital-detox", name: "Digital Detox", sortOrder: 10 },
  { slug: "personal-development", name: "Personal Development", sortOrder: 11 },
  { slug: "mixed", name: "Mixed Retreats", sortOrder: 12 },
];

const amenities = [
  { slug: "meals", name: "Meals included" },
  { slug: "surf", name: "Surf included" },
  { slug: "yoga", name: "Yoga included" },
  { slug: "airport-transfer", name: "Airport transfer" },
  { slug: "beginner-friendly", name: "Beginner friendly" },
];

async function upsertUser(input: {
  email: string;
  name: string;
  password: string;
  isAdmin?: boolean;
}) {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) return existing;
  const id = randomUUID();
  const user = await prisma.user.create({
    data: {
      id,
      email: input.email,
      name: input.name,
      emailVerified: true,
      isAdmin: Boolean(input.isAdmin),
      isDemo: true,
    },
  });
  await prisma.account.create({
    data: {
      id: randomUUID(),
      accountId: user.id,
      providerId: "credential",
      userId: user.id,
      password: await hashPassword(input.password),
    },
  });
  await prisma.guestProfile.create({
    data: { userId: user.id, firstName: input.name.split(" ")[0] },
  });
  return user;
}

async function main() {
  for (const category of categories) {
    await prisma.retreatCategory.upsert({
      where: { slug: category.slug },
      update: { name: category.name, sortOrder: category.sortOrder },
      create: category,
    });
  }
  for (const amenity of amenities) {
    await prisma.amenity.upsert({
      where: { slug: amenity.slug },
      update: { name: amenity.name },
      create: amenity,
    });
  }
  await prisma.cancellationPolicy.upsert({
    where: { slug: "flexible" },
    update: {},
    create: {
      slug: "flexible",
      name: "Flexible",
      isDefault: true,
      description:
        "Full refund if cancelled at least 30 days before the start date. 50% refund between 30 and 14 days. No refund within 14 days of the start date, unless the organizer cancels.",
    },
  });

  const settings: Record<string, string> = {
    platform_commission_percentage: "20",
    default_currency: "EUR",
    booking_mode: "request_to_book",
    commission_due: "included_in_guest_platform_share",
    commission_collection_method: "guest_pays_platform_share",
    payment_model: "two_payments_one_price",
    guest_payment_collected_by: "split_direct",
    balance_due_days_before: "30",
    guest_fee_enabled: "false",
    extras_in_commissionable_base: "true",
    discounts_in_commissionable_base: "true",
    taxes_in_commissionable_base: "false",
    listing_fee_amount_cents: "4900",
    listing_fee_currency: "EUR",
    listing_publication_days: "365",
    listing_auto_renew: "false",
    listing_fee_if_rejected: "no_refund",
  };
  for (const [key, value] of Object.entries(settings)) {
    await prisma.platformSetting.upsert({
      where: { key },
      update: { value },
      create: { key, value },
    });
  }

  const admin = await upsertUser({
    email: "admin@tamraghtretreats.com",
    name: "Platform Admin",
    password: "ChangeMeAdmin10",
    isAdmin: true,
  });
  const host = await upsertUser({
    email: "organizer@example.com",
    name: "Atlas Tide Host",
    password: "ChangeMeHost10",
  });
  const guest = await upsertUser({
    email: "guest@example.com",
    name: "Demo Guest",
    password: "ChangeMeGuest10",
  });

  const organizer = await prisma.organizerProfile.upsert({
    where: { userId: host.id },
    update: { status: "APPROVED", displayName: "Atlas Tide Retreats" },
    create: {
      userId: host.id,
      slug: "atlas-tide",
      displayName: "Atlas Tide Retreats",
      brandName: "Atlas Tide",
      bio: "Independent surf and yoga weeks in Tamraght.",
      status: "APPROVED",
      isDemo: true,
    },
  });
  await prisma.organizerPayoutProfile.upsert({
    where: { organizerId: organizer.id },
    update: {
      method: "CONNECTED_ACCOUNT",
      revolutIdentifier: null,
      instructions: null,
      onboardingStatus: "NOT_STARTED",
      payoutScheduleNote:
        "Guests pay 80% directly to the organizer. The platform does not transfer retreat funds.",
    },
    create: {
      organizerId: organizer.id,
      method: "CONNECTED_ACCOUNT",
      onboardingStatus: "NOT_STARTED",
      payoutScheduleNote:
        "Guests pay 80% directly to the organizer. The platform does not transfer retreat funds.",
    },
  });
  await prisma.organizerListingFeeOverride.upsert({
    where: { organizerId: organizer.id },
    update: { exempt: true, reason: "Founding demo organizer" },
    create: { organizerId: organizer.id, exempt: true, reason: "Founding demo organizer" },
  });

  const yoga = await prisma.retreatCategory.findUnique({ where: { slug: "yoga" } });
  const start = new Date();
  start.setUTCDate(start.getUTCDate() + 45);
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 6);

  const retreat = await prisma.retreat.upsert({
    where: { slug: "atlantic-yoga-week" },
    update: {
      status: "PUBLISHED",
      isListed: true,
      editorialApproved: true,
      isFeatured: true,
      listingFeeExempt: true,
    },
    create: {
      organizerId: organizer.id,
      categoryId: yoga?.id,
      slug: "atlantic-yoga-week",
      title: "Atlantic Yoga Week",
      shortDescription: "Seven slow days of yoga, ocean time and shared tables in Tamraght.",
      fullDescription:
        "Mornings on the mat, afternoons by the water, evenings around a long table. This is a small-group week hosted by an independent organizer.",
      locationLabel: "Tamraght, Morocco",
      languages: ["en", "fr"],
      status: "PUBLISHED",
      editorialApproved: true,
      isListed: true,
      isFeatured: true,
      isDemo: true,
      bookingMode: "REQUEST",
      paymentSchedule: "DEPOSIT_BALANCE",
      depositPercent: 30,
      balanceDueDaysBefore: 21,
      listingFeeExempt: true,
      commissionAcceptedAt: new Date(),
      publishedAt: new Date(),
      reviewedById: admin.id,
    },
  });

  await prisma.retreatHighlight.deleteMany({ where: { retreatId: retreat.id } });
  await prisma.retreatHighlight.createMany({
    data: [
      { retreatId: retreat.id, label: "Daily yoga", sortOrder: 0 },
      { retreatId: retreat.id, label: "Full-board meals", sortOrder: 1 },
      { retreatId: retreat.id, label: "Small group", sortOrder: 2 },
    ],
  });
  await prisma.retreatInclusion.deleteMany({ where: { retreatId: retreat.id } });
  await prisma.retreatInclusion.createMany({
    data: [
      { retreatId: retreat.id, label: "6 nights accommodation" },
      { retreatId: retreat.id, label: "All meals" },
      { retreatId: retreat.id, label: "Airport transfer option" },
    ],
  });
  await prisma.retreatProgramDay.deleteMany({ where: { retreatId: retreat.id } });
  await prisma.retreatProgramDay.createMany({
    data: [
      { retreatId: retreat.id, dayNumber: 1, title: "Arrive and settle", description: "Transfer, welcome tea, sunset walk." },
      { retreatId: retreat.id, dayNumber: 2, title: "Ocean morning", description: "Yoga, brunch, free afternoon." },
    ],
  });

  await prisma.retreatEdition.deleteMany({ where: { retreatId: retreat.id } });
  const edition = await prisma.retreatEdition.create({
    data: {
      retreatId: retreat.id,
      startDate: start,
      endDate: end,
      days: 7,
      nights: 6,
      totalSpots: 10,
      remainingSpots: 10,
      heldSpots: 0,
      status: "SCHEDULED",
    },
  });
  await prisma.pricingOption.create({
    data: {
      editionId: edition.id,
      name: "Shared room",
      occupancy: 2,
      priceAmount: 89000,
      currency: "EUR",
      priceBasis: "PER_PERSON",
      spots: 10,
      remainingSpots: 10,
    },
  });
  await prisma.retreatExtra.deleteMany({ where: { retreatId: retreat.id } });
  await prisma.retreatExtra.create({
    data: {
      retreatId: retreat.id,
      name: "Airport transfer",
      priceAmount: 3500,
      perPerson: false,
      commissionable: true,
    },
  });

  const existingPublication = await prisma.listingPublication.findFirst({
    where: { retreatId: retreat.id },
  });
  if (!existingPublication) {
    await prisma.listingPublication.create({
      data: {
        retreatId: retreat.id,
        organizerId: organizer.id,
        amountCents: 0,
        currency: "EUR",
        status: "EXEMPT",
        publicationDays: 365,
        autoRenew: false,
        exemptionReason: "Demo founding listing",
        periodStart: new Date(),
        periodEnd: new Date(Date.now() + 365 * 86400000),
        conditionsSnapshot: { payingDoesNotApprove: true },
      },
    });
  }

  console.info("Seeded demo users:");
  console.info("  admin@tamraghtretreats.com / ChangeMeAdmin10");
  console.info("  organizer@example.com / ChangeMeHost10");
  console.info("  guest@example.com / ChangeMeGuest10");
  void guest;
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
