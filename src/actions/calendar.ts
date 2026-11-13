"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireAdmin, requireSession } from "@/lib/session";
import { writeAudit } from "@/lib/audit";
import { syncExpiredAvailability } from "@/lib/availability";
import { sanitizeText } from "@/lib/sanitize";

async function canManageRetreat(userId: string, isAdmin: boolean, retreatId: string) {
  if (isAdmin) {
    const retreat = await prisma.retreat.findUnique({ where: { id: retreatId } });
    if (!retreat) throw new Error("Retreat not found");
    return retreat;
  }
  const organizer = await prisma.organizerProfile.findUnique({ where: { userId } });
  if (!organizer) throw new Error("Forbidden");
  const retreat = await prisma.retreat.findFirst({
    where: { id: retreatId, organizerId: organizer.id },
  });
  if (!retreat) throw new Error("Retreat not found");
  return retreat;
}

export async function addRetreatDate(retreatId: string, formData: FormData) {
  const session = await requireSession();
  if (!session) return { error: "Sign in required" };
  try {
    await canManageRetreat(session.user.id, session.user.isAdmin, retreatId);
    const start = String(formData.get("startDate") || "");
    const end = String(formData.get("endDate") || "");
    const spots = Number(formData.get("totalSpots") || 0);
    const price = Math.round(Number(formData.get("price") || 0) * 100);
    const availability = formData.get("availability") === "UNAVAILABLE" ? "UNAVAILABLE" : "AVAILABLE";
    if (!start || !end || spots < 1) {
      return { error: "Start date, end date and places are required." };
    }
    const startDate = new Date(`${start}T00:00:00.000Z`);
    const endDate = new Date(`${end}T00:00:00.000Z`);
    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime()) || endDate < startDate) {
      return { error: "Choose a valid date range." };
    }
    const days = Math.max(1, Math.round((endDate.getTime() - startDate.getTime()) / 86400000) + 1);
    const expired = startDate < new Date(new Date().setUTCHours(0, 0, 0, 0));
    const edition = await prisma.retreatEdition.create({
      data: {
        retreatId,
        name: sanitizeText(String(formData.get("name") || ""), 80) || null,
        startDate,
        endDate,
        days,
        nights: Math.max(0, days - 1),
        totalSpots: spots,
        remainingSpots: spots,
        status: "SCHEDULED",
        availability: expired ? "UNAVAILABLE" : availability,
      },
    });
    if (price > 0) {
      await prisma.pricingOption.create({
        data: {
          editionId: edition.id,
          name: sanitizeText(String(formData.get("priceName") || "Standard"), 80),
          occupancy: Number(formData.get("occupancy") || 1),
          priceAmount: price,
          currency: String(formData.get("currency") || "EUR"),
          priceBasis: "PER_PERSON",
          spots,
          remainingSpots: spots,
        },
      });
    }
    await writeAudit({
      actorId: session.user.id,
      action: "edition.created",
      entity: "RetreatEdition",
      entityId: edition.id,
    });
    revalidatePath(`/admin/retreats/${retreatId}`);
    revalidatePath(`/host/retreats/${retreatId}`);
    revalidatePath("/host/calendar");
    return { ok: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Could not add date." };
  }
}

export async function updateRetreatDate(editionId: string, formData: FormData) {
  const session = await requireSession();
  if (!session) return { error: "Sign in required" };
  const edition = await prisma.retreatEdition.findUnique({ where: { id: editionId } });
  if (!edition) return { error: "Date not found" };
  try {
    await canManageRetreat(session.user.id, session.user.isAdmin, edition.retreatId);
    const start = String(formData.get("startDate") || "");
    const end = String(formData.get("endDate") || "");
    const spots = Number(formData.get("totalSpots") || edition.totalSpots);
    const availability = formData.get("availability") === "UNAVAILABLE" ? "UNAVAILABLE" : "AVAILABLE";
    const startDate = start ? new Date(`${start}T00:00:00.000Z`) : edition.startDate;
    const endDate = end ? new Date(`${end}T00:00:00.000Z`) : edition.endDate;
    const days = Math.max(1, Math.round((endDate.getTime() - startDate.getTime()) / 86400000) + 1);
    const expired = startDate < new Date(new Date().setUTCHours(0, 0, 0, 0));
    await prisma.retreatEdition.update({
      where: { id: editionId },
      data: {
        startDate,
        endDate,
        days,
        nights: Math.max(0, days - 1),
        totalSpots: spots,
        remainingSpots: Math.min(edition.remainingSpots, spots),
        availability: expired ? "UNAVAILABLE" : availability,
      },
    });
    await writeAudit({
      actorId: session.user.id,
      action: "edition.updated",
      entity: "RetreatEdition",
      entityId: editionId,
    });
    await syncExpiredAvailability();
    revalidatePath(`/admin/retreats/${edition.retreatId}`);
    revalidatePath(`/host/retreats/${edition.retreatId}`);
    revalidatePath("/host/calendar");
    return { ok: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Could not update date." };
  }
}

export async function removeRetreatDate(editionId: string) {
  const session = await requireAdmin();
  if (!session) return { error: "Admin only" };
  const edition = await prisma.retreatEdition.findUnique({ where: { id: editionId } });
  if (!edition) return { error: "Date not found" };
  const openRequests = await prisma.enquiry.count({
    where: { editionId, status: { in: ["NEW", "CONTACTED", "IN_REVIEW", "APPROVED", "CONFIRMED"] } },
  });
  if (openRequests) {
    return { error: "Close or move open requests before removing this date." };
  }
  await prisma.pricingOption.deleteMany({ where: { editionId } });
  await prisma.retreatEdition.delete({ where: { id: editionId } });
  await writeAudit({
    actorId: session.user.id,
    action: "edition.removed",
    entity: "RetreatEdition",
    entityId: editionId,
  });
  revalidatePath(`/admin/retreats/${edition.retreatId}`);
  return { ok: true };
}

export async function runExpiredAvailabilitySync() {
  await syncExpiredAvailability();
}
