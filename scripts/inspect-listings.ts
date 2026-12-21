import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function iso(d: Date) {
  return d.toISOString().slice(0, 10);
}

async function main() {
  const retreats = await prisma.retreat.findMany({
    orderBy: { createdAt: "asc" },
    select: {
      slug: true,
      title: true,
      status: true,
      isListed: true,
      editorialApproved: true,
      isDemo: true,
      locationLabel: true,
      organizer: { select: { slug: true, status: true, isDemo: true, displayName: true } },
      categories: { select: { slug: true, name: true } },
      editions: {
        orderBy: { startDate: "asc" },
        select: {
          startDate: true,
          endDate: true,
          availability: true,
          remainingSpots: true,
          status: true,
        },
      },
    },
  });
  const enquiries = await prisma.enquiry.findMany({
    orderBy: { createdAt: "desc" },
    take: 10,
    select: { publicRef: true, status: true, email: true, createdAt: true, retreat: { select: { slug: true } } },
  });
  const users = await prisma.user.count();
  console.log(
    JSON.stringify(
      {
        now: new Date().toISOString(),
        users,
        enquiries: enquiries.length,
        recentEnquiries: enquiries,
        retreats: retreats.map((r) => ({
          slug: r.slug,
          title: r.title,
          status: r.status,
          isListed: r.isListed,
          editorialApproved: r.editorialApproved,
          isDemo: r.isDemo,
          location: r.locationLabel,
          organizer: r.organizer,
          categories: r.categories.map((c) => c.slug),
          editions: r.editions.map((e) => ({
            start: iso(e.startDate),
            end: iso(e.endDate),
            availability: e.availability,
            remaining: e.remainingSpots,
            status: e.status,
            requestable:
              e.status === "SCHEDULED" &&
              e.availability !== "UNAVAILABLE" &&
              e.startDate >= new Date(new Date().toISOString().slice(0, 10) + "T00:00:00.000Z") &&
              e.remainingSpots > 0,
          })),
        })),
      },
      null,
      2,
    ),
  );
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error instanceof Error ? error.message : error);
    await prisma.$disconnect();
    process.exit(1);
  });
