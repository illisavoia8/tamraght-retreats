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
  { slug: "surf", name: "Surf", sortOrder: 1 },
  { slug: "yoga", name: "Yoga", sortOrder: 2 },
  { slug: "surf-yoga", name: "Surf & Yoga", sortOrder: 3 },
  { slug: "wellness", name: "Wellness", sortOrder: 4 },
  { slug: "fitness", name: "Fitness", sortOrder: 5 },
  { slug: "creative", name: "Creative", sortOrder: 6 },
  { slug: "womens", name: "Women's Retreat", sortOrder: 7 },
  { slug: "mindfulness", name: "Mindfulness", sortOrder: 8 },
  { slug: "spiritual", name: "Spiritual Retreats", sortOrder: 9 },
  { slug: "skate", name: "Skate Retreats", sortOrder: 10 },
  { slug: "culture", name: "Culture Retreats", sortOrder: 11 },
  { slug: "adventure", name: "Adventure Retreats", sortOrder: 12 },
  { slug: "digital-detox", name: "Digital Detox", sortOrder: 13 },
  { slug: "personal-development", name: "Personal Development", sortOrder: 14 },
  { slug: "mixed", name: "Mixed Retreats", sortOrder: 15 },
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

async function ensureRetreatImage(
  retreatId: string,
  role: "COVER" | "GALLERY",
  storageKey: string,
  alt: string,
  sortOrder = 0,
) {
  const existing = await prisma.retreatImage.findFirst({
    where: { retreatId, storageKey },
  });
  if (existing) {
    await prisma.retreatImage.update({
      where: { id: existing.id },
      data: { role, alt, sortOrder },
    });
    return;
  }
  await prisma.retreatImage.create({
    data: { retreatId, storageKey, role, alt, sortOrder },
  });
}

async function ensureCategoryLink(retreatId: string, categoryId?: string | null) {
  if (!categoryId) return;
  await prisma.retreat.update({
    where: { id: retreatId },
    data: {
      categoryId,
      categories: { connect: { id: categoryId } },
    },
  });
}

async function ensureOrganizerImage(
  organizerId: string,
  role: "LOGO" | "COVER" | "GALLERY",
  storageKey: string,
  alt: string,
  sortOrder = 0,
) {
  const existing = await prisma.organizerImage.findFirst({
    where: { organizerId, storageKey },
  });
  if (existing) {
    await prisma.organizerImage.update({
      where: { id: existing.id },
      data: { role, alt, sortOrder },
    });
    return;
  }
  await prisma.organizerImage.create({
    data: { organizerId, storageKey, role, alt, sortOrder },
  });
}

async function main() {
  if (process.env.VERCEL || process.env.NODE_ENV === "production") {
    throw new Error(
      "Demo seed must not run online. Use `npx tsx scripts/provision-production.ts` instead.",
    );
  }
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
    company_bank_account_holder: "TEST Tamraght Retreats (local pilot only)",
    company_bank_iban: "TEST-IBAN-DO-NOT-USE",
    company_bank_bic: "TESTBIC1XXX",
    company_bank_name: "TEST BANK — not a live account",
    company_bank_currency: "EUR",
    company_bank_fees_fx_rules:
      "TEST only: sender pays transfer fees. Do not use for real collections. FX is not invented.",
    customer_booking_terms:
      "TEST customer terms for the local pilot. After availability is confirmed you pay 20% of the agreed total to the company account (hold only after manual verification) and 80% directly to the organizer, due 30 days before start — or both immediately if confirmation is inside that window. Email or a receipt does not confirm payment. The 20% is the platform commission.",
    platform_share_fiscal_label: "TEST platform 20% share",
    invoices_enabled: "false",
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
    update: {
      status: "APPROVED",
      displayName: "TEST Atlas Tide Retreats",
      bio: "DEMO organizer for the private Tamraght Retreats preview. Not a live business listing.",
      locationLabel: "Tamraght, Morocco",
      contactEmail: "organizer@example.com",
      website: "https://example.com",
      instagram: "atlas.tide.demo",
      facebook: "https://facebook.com/example",
      phone: "+212600000001",
      whatsapp: "+212600000001",
      animalWelfareStatus: "APPROVED",
      animalWelfareAcceptedAt: new Date(),
      animalWelfareAcceptedByName: host.name,
      animalWelfareVersion: "2026-11-05-v1",
      animalWelfareReviewedAt: new Date(),
      animalWelfareReviewedById: admin.id,
      commercialAgreementVersion: "2026-10-23-two-share-v1",
      commercialAgreementAcceptedAt: new Date(),
      commercialAgreementAcceptedByUserId: host.id,
      commercialAgreementAcceptedByName: host.name,
    },
    create: {
      userId: host.id,
      slug: "atlas-tide",
      displayName: "TEST Atlas Tide Retreats",
      brandName: "Atlas Tide",
      bio: "DEMO organizer for the private Tamraght Retreats preview. Not a live business listing.",
      locationLabel: "Tamraght, Morocco",
      contactEmail: "organizer@example.com",
      website: "https://example.com",
      instagram: "atlas.tide.demo",
      phone: "+212600000001",
      whatsapp: "+212600000001",
      status: "APPROVED",
      animalWelfareStatus: "APPROVED",
      animalWelfareAcceptedAt: new Date(),
      animalWelfareAcceptedByName: host.name,
      animalWelfareVersion: "2026-11-05-v1",
      isDemo: true,
      commercialAgreementVersion: "2026-10-23-two-share-v1",
      commercialAgreementAcceptedAt: new Date(),
      commercialAgreementAcceptedByUserId: host.id,
      commercialAgreementAcceptedByName: host.name,
    },
  });
  await prisma.organizerPayoutProfile.upsert({
    where: { organizerId: organizer.id },
    update: {
      method: "BANK_TRANSFER",
      revolutIdentifier: null,
      connectedAccountId: null,
      instructions: "TEST: organizer 80% is paid directly by the guest. Do not invent an IBAN.",
      onboardingStatus: "NOT_REQUIRED",
      payoutScheduleNote:
        "Guests pay 80% directly to the organizer. The platform does not transfer retreat funds.",
    },
    create: {
      organizerId: organizer.id,
      method: "BANK_TRANSFER",
      onboardingStatus: "NOT_REQUIRED",
      instructions: "TEST: organizer 80% is paid directly by the guest. Do not invent an IBAN.",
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
      title: "DEMO — Atlantic Yoga Week",
      languages: ["English", "French"],
      isDemo: true,
      status: "PUBLISHED",
      isListed: true,
      editorialApproved: true,
      isFeatured: true,
      groupSizeMin: 4,
      groupSizeMax: 10,
      animalWelfareStatus: "APPROVED",
      animalWelfareConfirmedAt: new Date(),
      animalWelfareConfirmedByName: host.name,
      animalWelfareReviewedAt: new Date(),
      animalWelfareReviewedById: admin.id,
      listingFeeExempt: true,
      bookingMode: "REQUEST",
      paymentSchedule: "FULL",
      depositPercent: null,
      balanceDueDaysBefore: 30,
      twoSharePathEnabled: true,
      commercialAgreementVersion: "2026-10-23-two-share-v1",
    },
    create: {
      organizerId: organizer.id,
      categoryId: yoga?.id,
      slug: "atlantic-yoga-week",
      title: "DEMO — Atlantic Yoga Week",
      shortDescription: "Seven slow days of yoga, ocean time and shared tables in Tamraght.",
      fullDescription:
        "Mornings on the mat, afternoons by the water, evenings around a long table. This is a small-group week hosted by an independent organizer.",
      locationLabel: "Tamraght, Morocco",
      languages: ["English", "French"],
      status: "PUBLISHED",
      editorialApproved: true,
      isListed: true,
      isFeatured: true,
      isDemo: true,
      groupSizeMin: 4,
      groupSizeMax: 10,
      animalWelfareStatus: "APPROVED",
      animalWelfareConfirmedAt: new Date(),
      animalWelfareConfirmedByName: host.name,
      animalWelfareReviewedAt: new Date(),
      animalWelfareReviewedById: admin.id,
      bookingMode: "REQUEST",
      paymentSchedule: "FULL",
      depositPercent: null,
      balanceDueDaysBefore: 30,
      twoSharePathEnabled: true,
      commercialAgreementVersion: "2026-10-23-two-share-v1",
      listingFeeExempt: true,
      commissionAcceptedAt: new Date(),
      publishedAt: new Date(),
      reviewedById: admin.id,
    },
  });
  await ensureCategoryLink(retreat.id, yoga?.id);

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
  await prisma.retreatExclusion.deleteMany({ where: { retreatId: retreat.id } });
  await prisma.retreatExclusion.createMany({
    data: [{ retreatId: retreat.id, label: "Flights" }, { retreatId: retreat.id, label: "Travel insurance" }],
  });
  await prisma.retreatRoom.deleteMany({ where: { retreatId: retreat.id } });
  await prisma.retreatRoom.create({
    data: {
      retreatId: retreat.id,
      name: "Shared twin",
      occupancy: 2,
      bedType: "Twin",
      description: "DEMO shared room facing the village.",
    },
  });
  await prisma.retreatProgramDay.deleteMany({ where: { retreatId: retreat.id } });
  await prisma.retreatProgramDay.createMany({
    data: [
      { retreatId: retreat.id, dayNumber: 1, title: "Arrive and settle", description: "Transfer, welcome tea, sunset walk." },
      { retreatId: retreat.id, dayNumber: 2, title: "Ocean morning", description: "Yoga, brunch, free afternoon." },
    ],
  });
  await prisma.retreatTeacher.deleteMany({ where: { retreatId: retreat.id } });
  await prisma.retreatTeacher.create({
    data: {
      retreatId: retreat.id,
      name: "DEMO Maya El Atlas",
      role: "Lead teacher",
      bio: "TEST teacher profile for the private preview. Not a live instructor listing.",
      sortOrder: 0,
    },
  });
  await ensureRetreatImage(retreat.id, "COVER", "/placeholders/yoga.svg", "DEMO Atlantic Yoga Week", 0);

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

  const skateCat = await prisma.retreatCategory.findUnique({ where: { slug: "skate" } });
  const cultureCat = await prisma.retreatCategory.findUnique({ where: { slug: "culture" } });
  const surfCat = await prisma.retreatCategory.findUnique({ where: { slug: "surf" } });
  const fitnessCat = await prisma.retreatCategory.findUnique({ where: { slug: "fitness" } });
  const creativeCat = await prisma.retreatCategory.findUnique({ where: { slug: "creative" } });

  const skateStart = new Date();
  skateStart.setUTCDate(skateStart.getUTCDate() + 70);
  const skateEnd = new Date(skateStart);
  skateEnd.setUTCDate(skateEnd.getUTCDate() + 5);
  const expiredStart = new Date();
  expiredStart.setUTCDate(expiredStart.getUTCDate() - 20);
  const expiredEnd = new Date(expiredStart);
  expiredEnd.setUTCDate(expiredEnd.getUTCDate() + 5);

  const skateRetreat = await prisma.retreat.upsert({
    where: { slug: "demo-tamraght-skate-week" },
    update: {
      title: "DEMO — Tamraght Skate Week",
      isListed: true,
      status: "PUBLISHED",
      editorialApproved: true,
      animalWelfareStatus: "APPROVED",
      languages: ["English", "French"],
    },
    create: {
      organizerId: organizer.id,
      categoryId: fitnessCat?.id ?? skateCat?.id,
      slug: "demo-tamraght-skate-week",
      title: "DEMO — Tamraght Skate Week",
      shortDescription: "TEST skate week on Tamraght streets and the Atlantic edge. Demo data only.",
      fullDescription:
        "A labelled DEMO skate retreat for the private catalogue. Mornings on the board, afternoons by the water. Not a live customer listing.",
      locationLabel: "Tamraght, Morocco",
      languages: ["English", "French"],
      status: "PUBLISHED",
      editorialApproved: true,
      isListed: true,
      isFeatured: true,
      isDemo: true,
      bookingMode: "REQUEST",
      listingFeeExempt: true,
      groupSizeMin: 6,
      groupSizeMax: 12,
      animalWelfareStatus: "APPROVED",
      animalWelfareConfirmedAt: new Date(),
      animalWelfareConfirmedByName: host.name,
      publishedAt: new Date(),
      reviewedById: admin.id,
    },
  });
  await ensureCategoryLink(skateRetreat.id, skateCat?.id);
  await ensureCategoryLink(skateRetreat.id, fitnessCat?.id);
  await prisma.retreatInclusion.deleteMany({ where: { retreatId: skateRetreat.id } });
  await prisma.retreatInclusion.createMany({
    data: [
      { retreatId: skateRetreat.id, label: "Skate coaching" },
      { retreatId: skateRetreat.id, label: "Shared lodging" },
    ],
  });
  await prisma.retreatExclusion.deleteMany({ where: { retreatId: skateRetreat.id } });
  await prisma.retreatExclusion.createMany({
    data: [{ retreatId: skateRetreat.id, label: "Flights" }, { retreatId: skateRetreat.id, label: "Board rental" }],
  });
  await prisma.retreatEdition.deleteMany({ where: { retreatId: skateRetreat.id } });
  const skateEdition = await prisma.retreatEdition.create({
    data: {
      retreatId: skateRetreat.id,
      startDate: skateStart,
      endDate: skateEnd,
      days: 6,
      nights: 5,
      totalSpots: 12,
      remainingSpots: 12,
      status: "SCHEDULED",
      availability: "AVAILABLE",
    },
  });
  await prisma.pricingOption.create({
    data: {
      editionId: skateEdition.id,
      name: "Shared room",
      occupancy: 2,
      priceAmount: 72000,
      currency: "EUR",
      spots: 12,
      remainingSpots: 12,
    },
  });
  await prisma.retreatProgramDay.deleteMany({ where: { retreatId: skateRetreat.id } });
  await prisma.retreatProgramDay.createMany({
    data: [
      { retreatId: skateRetreat.id, dayNumber: 1, title: "Arrive and skate", description: "Village orientation and an easy session." },
      { retreatId: skateRetreat.id, dayNumber: 2, title: "Atlantic lines", description: "Coaching in the morning, free skate after lunch." },
    ],
  });
  await ensureRetreatImage(skateRetreat.id, "COVER", "/placeholders/skate.svg", "DEMO Tamraght Skate Week", 0);
  const expiredEdition = await prisma.retreatEdition.create({
    data: {
      retreatId: skateRetreat.id,
      startDate: expiredStart,
      endDate: expiredEnd,
      days: 6,
      nights: 5,
      totalSpots: 12,
      remainingSpots: 12,
      status: "SCHEDULED",
      availability: "AVAILABLE",
    },
  });
  void expiredEdition;

  const cultureStart = new Date();
  cultureStart.setUTCDate(cultureStart.getUTCDate() + 90);
  const cultureEnd = new Date(cultureStart);
  cultureEnd.setUTCDate(cultureEnd.getUTCDate() + 4);
  const cultureRetreat = await prisma.retreat.upsert({
    where: { slug: "demo-tamraght-culture-days" },
    update: {
      title: "DEMO — Tamraght Culture Days",
      isListed: true,
      status: "PUBLISHED",
      editorialApproved: true,
      languages: ["English", "French", "Arabic"],
    },
    create: {
      organizerId: organizer.id,
      categoryId: creativeCat?.id ?? cultureCat?.id,
      slug: "demo-tamraght-culture-days",
      title: "DEMO — Tamraght Culture Days",
      shortDescription: "TEST culture days in Tamraght village. Demo data only.",
      fullDescription:
        "A labelled DEMO culture retreat: market mornings, kitchen time, and a slow walk to the viewpoint. Not a live customer listing.",
      locationLabel: "Tamraght, Morocco",
      languages: ["English", "French", "Arabic"],
      status: "PUBLISHED",
      editorialApproved: true,
      isListed: true,
      isDemo: true,
      bookingMode: "REQUEST",
      listingFeeExempt: true,
      groupSizeMin: 4,
      groupSizeMax: 8,
      animalWelfareStatus: "PENDING_REVIEW",
      publishedAt: new Date(),
      reviewedById: admin.id,
    },
  });
  await ensureCategoryLink(cultureRetreat.id, cultureCat?.id);
  await ensureCategoryLink(cultureRetreat.id, creativeCat?.id);
  await prisma.retreatInclusion.deleteMany({ where: { retreatId: cultureRetreat.id } });
  await prisma.retreatInclusion.createMany({
    data: [
      { retreatId: cultureRetreat.id, label: "Shared meals" },
      { retreatId: cultureRetreat.id, label: "Village walks" },
    ],
  });
  await prisma.retreatExclusion.deleteMany({ where: { retreatId: cultureRetreat.id } });
  await prisma.retreatExclusion.createMany({
    data: [{ retreatId: cultureRetreat.id, label: "Flights" }],
  });
  await prisma.retreatEdition.deleteMany({ where: { retreatId: cultureRetreat.id } });
  const cultureEdition = await prisma.retreatEdition.create({
    data: {
      retreatId: cultureRetreat.id,
      startDate: cultureStart,
      endDate: cultureEnd,
      days: 5,
      nights: 4,
      totalSpots: 8,
      remainingSpots: 8,
      status: "SCHEDULED",
      availability: "AVAILABLE",
    },
  });
  await prisma.pricingOption.create({
    data: {
      editionId: cultureEdition.id,
      name: "Shared room",
      occupancy: 2,
      priceAmount: 64000,
      currency: "EUR",
      spots: 8,
      remainingSpots: 8,
    },
  });
  await prisma.retreatEdition.create({
    data: {
      retreatId: cultureRetreat.id,
      startDate: new Date(Date.UTC(cultureStart.getUTCFullYear(), cultureStart.getUTCMonth() + 1, 12)),
      endDate: new Date(Date.UTC(cultureStart.getUTCFullYear(), cultureStart.getUTCMonth() + 1, 16)),
      days: 5,
      nights: 4,
      totalSpots: 8,
      remainingSpots: 8,
      status: "SCHEDULED",
      availability: "UNAVAILABLE",
    },
  });
  await prisma.retreatProgramDay.deleteMany({ where: { retreatId: cultureRetreat.id } });
  await prisma.retreatProgramDay.createMany({
    data: [
      { retreatId: cultureRetreat.id, dayNumber: 1, title: "Market morning", description: "Walk the village and share tea." },
      { retreatId: cultureRetreat.id, dayNumber: 2, title: "Kitchen time", description: "Cook with the host family, then a slow viewpoint walk." },
    ],
  });
  await ensureRetreatImage(cultureRetreat.id, "COVER", "/placeholders/culture.svg", "DEMO Tamraght Culture Days", 0);

  const pendingListing = await prisma.retreat.upsert({
    where: { slug: "demo-pending-surf-draft" },
    update: {
      status: "PENDING_REVIEW",
      isListed: false,
      editorialApproved: false,
      publishedAt: null,
      title: "DEMO — Pending Surf Week",
    },
    create: {
      organizerId: organizer.id,
      categoryId: surfCat?.id,
      slug: "demo-pending-surf-draft",
      title: "DEMO — Pending Surf Week",
      shortDescription: "TEST listing waiting for admin review. Must not appear in the catalogue.",
      fullDescription: "Unpublished DEMO surf week used to test pending-review hiding.",
      locationLabel: "Tamraght, Morocco",
      languages: ["English"],
      status: "PENDING_REVIEW",
      isListed: false,
      isDemo: true,
      bookingMode: "REQUEST",
      editorialApproved: false,
    },
  });
  await ensureCategoryLink(pendingListing.id, surfCat?.id);
  await ensureRetreatImage(
    pendingListing.id,
    "COVER",
    "/placeholders/surf.svg",
    "DEMO Pending Surf Week",
    0,
  );
  await ensureOrganizerImage(organizer.id, "LOGO", "/placeholders/organizer.svg", organizer.displayName, 0);
  await ensureOrganizerImage(
    organizer.id,
    "COVER",
    "/placeholders/organizer-cover.svg",
    `${organizer.displayName} cover`,
    1,
  );

  await prisma.enquiry.upsert({
    where: { publicRef: "RQ-DEMO-000001" },
    update: {
      retreatId: retreat.id,
      editionId: edition.id,
      organizerId: organizer.id,
      userId: guest.id,
      status: "NEW",
      isDemo: true,
    },
    create: {
      publicRef: "RQ-DEMO-000001",
      retreatId: retreat.id,
      editionId: edition.id,
      organizerId: organizer.id,
      userId: guest.id,
      name: "Demo Guest",
      email: "guest@example.com",
      country: "Italy",
      whatsapp: "+39000000000",
      guests: 2,
      datesLabel: `${start.toISOString().slice(0, 10)} – ${end.toISOString().slice(0, 10)}`,
      message: "TEST request for the private preview. Not a live booking.",
      status: "NEW",
      isDemo: true,
      termsAcceptedAt: new Date(),
      animalWelfareAcceptedAt: new Date(),
    },
  });

  const pendingHost = await upsertUser({
    email: "pending-organizer@example.com",
    name: "Pending Demo Host",
    password: "ChangeMeHost10",
  });
  await prisma.organizerProfile.upsert({
    where: { userId: pendingHost.id },
    update: { status: "PENDING_REVIEW", displayName: "TEST Pending Organizer" },
    create: {
      userId: pendingHost.id,
      slug: "test-pending-organizer",
      displayName: "TEST Pending Organizer",
      bio: "DEMO organizer waiting for admin approval. Must not appear publicly.",
      locationLabel: "Tamraght, Morocco",
      status: "PENDING_REVIEW",
      animalWelfareStatus: "PENDING_REVIEW",
      isDemo: true,
    },
  });

  console.info("Seeded DEMO / TEST users (not real customers):");
  console.info("  admin@tamraghtretreats.com / ChangeMeAdmin10");
  console.info("  organizer@example.com / ChangeMeHost10");
  console.info("  guest@example.com / ChangeMeGuest10");
  console.info("  pending-organizer@example.com / ChangeMeHost10");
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
