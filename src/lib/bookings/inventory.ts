import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";

const ACTIVE_BOOKING = [
  "HOLD",
  "REQUESTED",
  "ACCEPTED",
  "PENDING",
  "AWAITING_PAYMENT",
  "CONFIRMED",
] as const;

export async function expireHolds(now = new Date()) {
  const expired = await prisma.inventoryHold.findMany({
    where: { status: "ACTIVE", expiresAt: { lte: now } },
  });

  for (const hold of expired) {
    await prisma.$transaction(async (tx) => {
      const current = await tx.inventoryHold.findUnique({ where: { id: hold.id } });
      if (!current || current.status !== "ACTIVE") return;
      await releaseHoldTx(tx, current.id, "EXPIRED");
      if (current.bookingId) {
        await tx.booking.update({
          where: { id: current.bookingId },
          data: { status: "EXPIRED", paymentStatus: "FAILED" },
        });
      }
    });
  }

  return expired.length;
}

async function releaseHoldTx(
  tx: Prisma.TransactionClient,
  holdId: string,
  status: "EXPIRED" | "RELEASED",
) {
  const hold = await tx.inventoryHold.findUnique({ where: { id: holdId } });
  if (!hold || hold.status !== "ACTIVE") return;

  const edition = await tx.retreatEdition.update({
    where: { id: hold.editionId },
    data: {
      remainingSpots: { increment: hold.spots },
      heldSpots: { decrement: hold.spots },
      status: "SCHEDULED",
    },
  });

  if (edition.inventoryGroupId) {
    await tx.inventoryGroup.update({
      where: { id: edition.inventoryGroupId },
      data: { remainingSpots: { increment: hold.spots } },
    });
  }

  if (hold.pricingOptionId) {
    await tx.pricingOption.updateMany({
      where: { id: hold.pricingOptionId, remainingSpots: { not: null } },
      data: { remainingSpots: { increment: hold.spots } },
    });
  }

  await tx.inventoryHold.update({
    where: { id: holdId },
    data: { status, releasedAt: new Date() },
  });
}

export async function releaseHold(holdId: string) {
  await prisma.$transaction(async (tx) => {
    await releaseHoldTx(tx, holdId, "RELEASED");
  });
}

export async function consumeHold(holdId: string) {
  await prisma.inventoryHold.updateMany({
    where: { id: holdId, status: "ACTIVE" },
    data: { status: "CONSUMED" },
  });
}

export async function takeInventory(input: {
  editionId: string;
  pricingOptionId?: string | null;
  spots: number;
  expiresAt: Date;
  bookingId?: string;
}) {
  return prisma.$transaction(async (tx) => {
    const edition = await tx.retreatEdition.findUnique({
      where: { id: input.editionId },
      include: { inventoryGroup: true },
    });
    if (!edition || edition.status !== "SCHEDULED") {
      throw new Error("This departure is not open for booking.");
    }

    const editionUpdated = await tx.retreatEdition.updateMany({
      where: { id: edition.id, remainingSpots: { gte: input.spots }, status: "SCHEDULED" },
      data: {
        remainingSpots: { decrement: input.spots },
        heldSpots: { increment: input.spots },
      },
    });
    if (editionUpdated.count !== 1) {
      throw new Error("Those spots are no longer available.");
    }

    if (edition.inventoryGroupId) {
      const groupUpdated = await tx.inventoryGroup.updateMany({
        where: { id: edition.inventoryGroupId, remainingSpots: { gte: input.spots } },
        data: { remainingSpots: { decrement: input.spots } },
      });
      if (groupUpdated.count !== 1) {
        throw new Error("Shared inventory for this departure is no longer available.");
      }
    }

    if (input.pricingOptionId) {
      const option = await tx.pricingOption.findUnique({ where: { id: input.pricingOptionId } });
      if (option?.remainingSpots !== null && option?.remainingSpots !== undefined) {
        const optionUpdated = await tx.pricingOption.updateMany({
          where: { id: option.id, remainingSpots: { gte: input.spots } },
          data: { remainingSpots: { decrement: input.spots } },
        });
        if (optionUpdated.count !== 1) {
          throw new Error("That room type is no longer available.");
        }
      }
    }

    const refreshed = await tx.retreatEdition.findUnique({ where: { id: edition.id } });
    if (refreshed && refreshed.remainingSpots <= 0) {
      await tx.retreatEdition.update({
        where: { id: edition.id },
        data: { status: "SOLD_OUT" },
      });
    }

    return tx.inventoryHold.create({
      data: {
        editionId: edition.id,
        pricingOptionId: input.pricingOptionId || null,
        bookingId: input.bookingId,
        spots: input.spots,
        expiresAt: input.expiresAt,
        status: "ACTIVE",
      },
    });
  });
}

export function spotsForBooking(guestCount: number, occupancy: number, basis: string) {
  if (basis === "PER_ROOM") {
    return Math.max(1, Math.ceil(guestCount / Math.max(1, occupancy)));
  }
  return guestCount;
}

export { ACTIVE_BOOKING };
