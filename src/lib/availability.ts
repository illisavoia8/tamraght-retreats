import { prisma } from "@/lib/db";
import type { Prisma } from "@prisma/client";

export function startOfUtcDay(date = new Date()) {
  const copy = new Date(date);
  copy.setUTCHours(0, 0, 0, 0);
  return copy;
}

export async function syncExpiredAvailability() {
  const today = startOfUtcDay();
  await prisma.retreatEdition.updateMany({
    where: {
      startDate: { lt: today },
      availability: "AVAILABLE",
    },
    data: { availability: "UNAVAILABLE" },
  });
}

export function availableEditionWhere(today = startOfUtcDay()): Prisma.RetreatEditionWhereInput {
  return {
    status: "SCHEDULED",
    availability: "AVAILABLE",
    startDate: { gte: today },
    remainingSpots: { gt: 0 },
  };
}

export function isEditionRequestable(edition: {
  status: string;
  availability?: string | null;
  startDate: Date;
  remainingSpots: number;
}) {
  const today = startOfUtcDay();
  return (
    edition.status === "SCHEDULED" &&
    edition.availability !== "UNAVAILABLE" &&
    edition.startDate >= today &&
    edition.remainingSpots > 0
  );
}
