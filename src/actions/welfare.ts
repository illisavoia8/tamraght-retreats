"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireAdmin, requireSession } from "@/lib/session";
import { writeAudit } from "@/lib/audit";
import { ANIMAL_WELFARE_STATEMENTS, ANIMAL_WELFARE_VERSION } from "@/lib/animal-welfare";
import { sanitizeOptional } from "@/lib/sanitize";

export async function acceptOrganizerAnimalWelfare() {
  const session = await requireSession();
  if (!session) return { error: "Sign in required" };
  const organizer = await prisma.organizerProfile.findUnique({ where: { userId: session.user.id } });
  if (!organizer) return { error: "Organizer profile required" };

  const now = new Date();
  await prisma.animalWelfareDeclaration.create({
    data: {
      organizerId: organizer.id,
      acceptedAt: now,
      acceptedByUserId: session.user.id,
      acceptedByName: session.user.name,
      version: ANIMAL_WELFARE_VERSION,
      statements: [...ANIMAL_WELFARE_STATEMENTS],
      complianceStatus: "PENDING_REVIEW",
    },
  });
  await prisma.organizerProfile.update({
    where: { id: organizer.id },
    data: {
      animalWelfareStatus: "PENDING_REVIEW",
      animalWelfareAcceptedAt: now,
      animalWelfareAcceptedByName: session.user.name,
      animalWelfareVersion: ANIMAL_WELFARE_VERSION,
    },
  });
  await writeAudit({
    actorId: session.user.id,
    action: "welfare.organizer_accepted",
    entity: "OrganizerProfile",
    entityId: organizer.id,
  });
  revalidatePath("/host");
  revalidatePath("/host/profile");
  revalidatePath("/admin/organizers");
  return { ok: true };
}

export async function confirmListingAnimalWelfare(retreatId: string) {
  const session = await requireSession();
  if (!session) return { error: "Sign in required" };
  const organizer = await prisma.organizerProfile.findUnique({ where: { userId: session.user.id } });
  const retreat = await prisma.retreat.findFirst({
    where: session.user.isAdmin
      ? { id: retreatId }
      : { id: retreatId, organizerId: organizer?.id ?? "__none__" },
  });
  if (!retreat) return { error: "Retreat not found" };
  const now = new Date();
  await prisma.animalWelfareDeclaration.create({
    data: {
      organizerId: retreat.organizerId,
      retreatId: retreat.id,
      acceptedAt: now,
      acceptedByUserId: session.user.id,
      acceptedByName: session.user.name,
      version: ANIMAL_WELFARE_VERSION,
      statements: [...ANIMAL_WELFARE_STATEMENTS],
      complianceStatus: "PENDING_REVIEW",
    },
  });
  await prisma.retreat.update({
    where: { id: retreatId },
    data: {
      animalWelfareStatus: "PENDING_REVIEW",
      animalWelfareConfirmedAt: now,
      animalWelfareConfirmedByName: session.user.name,
    },
  });
  await writeAudit({
    actorId: session.user.id,
    action: "welfare.listing_confirmed",
    entity: "Retreat",
    entityId: retreatId,
  });
  revalidatePath(`/host/retreats/${retreatId}`);
  revalidatePath(`/admin/retreats/${retreatId}`);
  return { ok: true };
}

export async function reviewAnimalWelfare(formData: FormData) {
  const session = await requireAdmin();
  if (!session) return { error: "Admin only" };
  const target = String(formData.get("target") || "");
  const id = String(formData.get("id") || "");
  const decision = String(formData.get("decision") || "");
  const reason = sanitizeOptional(formData.get("reason"), 2000);
  const now = new Date();

  if (!["APPROVED", "REJECTED", "SUSPENDED"].includes(decision)) {
    return { error: "Choose approve, reject or suspend." };
  }

  if (target === "organizer") {
    const organizer = await prisma.organizerProfile.findUnique({ where: { id } });
    if (!organizer) return { error: "Organizer not found" };
    await prisma.organizerProfile.update({
      where: { id },
      data: {
        animalWelfareStatus: decision as never,
        animalWelfareReviewedAt: now,
        animalWelfareReviewedById: session.user.id,
        ...(decision === "REJECTED" ? { rejectedReason: reason } : {}),
        ...(decision === "SUSPENDED"
          ? { status: "SUSPENDED", suspendedReason: reason, }
          : {}),
      },
    });
    await prisma.animalWelfareDeclaration.updateMany({
      where: { organizerId: id, retreatId: null },
      data: {
        complianceStatus: decision as never,
        adminReviewedAt: now,
        adminReviewedById: session.user.id,
        rejectionReason: decision === "REJECTED" ? reason : null,
        suspensionReason: decision === "SUSPENDED" ? reason : null,
      },
    });
    if (decision === "SUSPENDED") {
      await prisma.retreat.updateMany({
        where: { organizerId: id },
        data: { isListed: false, status: "SUSPENDED", animalWelfareStatus: "SUSPENDED" },
      });
    }
    revalidatePath("/admin/organizers");
  } else if (target === "retreat") {
    const retreat = await prisma.retreat.findUnique({ where: { id } });
    if (!retreat) return { error: "Retreat not found" };
    await prisma.retreat.update({
      where: { id },
      data: {
        animalWelfareStatus: decision as never,
        animalWelfareReviewedAt: now,
        animalWelfareReviewedById: session.user.id,
        ...(decision === "SUSPENDED" ? { isListed: false, status: "SUSPENDED", reviewNotes: reason } : {}),
      },
    });
    await prisma.animalWelfareDeclaration.updateMany({
      where: { retreatId: id },
      data: {
        complianceStatus: decision as never,
        adminReviewedAt: now,
        adminReviewedById: session.user.id,
        rejectionReason: decision === "REJECTED" ? reason : null,
        suspensionReason: decision === "SUSPENDED" ? reason : null,
      },
    });
    revalidatePath("/admin/retreats");
    revalidatePath(`/admin/retreats/${id}`);
  } else {
    return { error: "Unknown welfare target." };
  }

  await writeAudit({
    actorId: session.user.id,
    action: `welfare.${decision.toLowerCase()}`,
    entity: target === "organizer" ? "OrganizerProfile" : "Retreat",
    entityId: id,
    metadata: { reason },
  });
  return { ok: true };
}
