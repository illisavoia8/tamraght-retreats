import { PrismaClient } from "@prisma/client";
import { randomBytes, randomUUID, scryptSync } from "crypto";
import { HOME_CATEGORY_CUBES } from "../src/lib/home-categories";

const prisma = new PrismaClient();

const BLOCKED_DEMO_EMAILS = [
  "admin@tamraghtretreats.com",
  "organizer@example.com",
  "guest@example.com",
  "pending-organizer@example.com",
];

const AMENITIES = [
  { slug: "meals", name: "Meals included" },
  { slug: "surf", name: "Surf included" },
  { slug: "yoga", name: "Yoga included" },
  { slug: "airport-transfer", name: "Airport transfer" },
  { slug: "beginner-friendly", name: "Beginner friendly" },
];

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

async function assertNoDemoData() {
  const blocked = await prisma.user.findMany({
    where: { OR: [{ email: { in: BLOCKED_DEMO_EMAILS } }, { isDemo: true }] },
    select: { email: true, isDemo: true },
  });
  if (blocked.length) {
    throw new Error(
      `Production DB contains demo users (${blocked.map((row) => row.email).join(", ")}). Do not import the local database. Start from an empty Supabase project and run Prisma migrations only.`,
    );
  }
  const demoRetreats = await prisma.retreat.count({ where: { isDemo: true } });
  if (demoRetreats) {
    throw new Error("Production DB contains demo retreats. Use a fresh database.");
  }
}

async function upsertCatalogBasics() {
  for (const [index, cube] of HOME_CATEGORY_CUBES.entries()) {
    await prisma.retreatCategory.upsert({
      where: { slug: cube.slug },
      update: { name: cube.name, sortOrder: index + 1, isActive: true },
      create: { slug: cube.slug, name: cube.name, sortOrder: index + 1, isActive: true },
    });
  }
  for (const amenity of AMENITIES) {
    await prisma.amenity.upsert({
      where: { slug: amenity.slug },
      update: { name: amenity.name },
      create: amenity,
    });
  }
  await prisma.cancellationPolicy.upsert({
    where: { slug: "flexible" },
    update: { isDefault: true },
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
    payment_model: "two_payments_one_price",
    invoices_enabled: "false",
  };
  for (const [key, value] of Object.entries(settings)) {
    await prisma.platformSetting.upsert({
      where: { key },
      update: {},
      create: { key, value },
    });
  }
}

async function bootstrapAdmin() {
  const email = process.env.ADMIN_BOOTSTRAP_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_BOOTSTRAP_PASSWORD?.trim();
  const name = process.env.ADMIN_BOOTSTRAP_NAME?.trim() || "Tamraght Retreats Admin";
  if (!email || !password) {
    const admins = await prisma.user.count({ where: { isAdmin: true } });
    console.info(
      admins
        ? "Admin already present; bootstrap env not required."
        : "No admin yet. Set ADMIN_BOOTSTRAP_EMAIL and ADMIN_BOOTSTRAP_PASSWORD on Vercel, then redeploy once. Remove the password afterwards.",
    );
    return;
  }
  if (BLOCKED_DEMO_EMAILS.includes(email)) {
    throw new Error("ADMIN_BOOTSTRAP_EMAIL cannot be a demo address.");
  }
  if (password.length < 10) {
    throw new Error("ADMIN_BOOTSTRAP_PASSWORD must be at least 10 characters.");
  }
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    if (!existing.isAdmin) {
      await prisma.user.update({ where: { id: existing.id }, data: { isAdmin: true, isDemo: false } });
    }
    console.info("Admin user already exists; password was not changed.");
    return;
  }
  const id = randomUUID();
  await prisma.user.create({
    data: {
      id,
      email,
      name,
      emailVerified: true,
      isAdmin: true,
      isDemo: false,
    },
  });
  await prisma.account.create({
    data: {
      id: randomUUID(),
      accountId: id,
      providerId: "credential",
      userId: id,
      password: await hashPassword(password),
    },
  });
  await prisma.guestProfile.create({
    data: { userId: id, firstName: name.split(" ")[0] },
  });
  console.info("Admin user created. Remove ADMIN_BOOTSTRAP_PASSWORD from Vercel after login.");
}

async function main() {
  if (process.env.ALLOW_DEMO_SEED === "true") {
    throw new Error("ALLOW_DEMO_SEED is set. Production provision refuses demo seed.");
  }
  await assertNoDemoData();
  await upsertCatalogBasics();
  await bootstrapAdmin();
  const categories = await prisma.retreatCategory.count({
    where: { slug: { in: HOME_CATEGORY_CUBES.map((cube) => cube.slug) } },
  });
  const admins = await prisma.user.count({ where: { isAdmin: true, isDemo: false } });
  console.info(`Provision OK. officialCategories=${categories} admins=${admins}`);
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
