"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { writeAudit } from "@/lib/audit";
import { publishRetreat } from "@/lib/snapshot";
import { sanitizeOptional, sanitizeText, slugify } from "@/lib/sanitize";
import { saveUpload } from "@/lib/uploads";
import { parseCategoryIds, setRetreatCategories } from "@/lib/retreat-categories";

async function admin() {
  const session = await requireAdmin();
  if (!session) throw new Error("Admin only");
  return session;
}

export async function reviewOrganizerProfile(organizerId: string, formData: FormData) {
  const session = await admin();
  const decision = String(formData.get("decision") || "");
  const note = sanitizeOptional(formData.get("note"), 4000);
  const organizer = await prisma.organizerProfile.findUnique({ where: { id: organizerId } });
  if (!organizer) return { error: "Organizer not found" };

  if (decision === "APPROVED") {
    await prisma.organizerProfile.update({
      where: { id: organizerId },
      data: { status: "APPROVED", adminReviewNotes: note, rejectedReason: null, suspendedReason: null },
    });
  } else if (decision === "REJECTED") {
    await prisma.organizerProfile.update({
      where: { id: organizerId },
      data: { status: "REJECTED", adminReviewNotes: note, rejectedReason: note },
    });
  } else if (decision === "SUSPENDED") {
    await prisma.organizerProfile.update({
      where: { id: organizerId },
      data: { status: "SUSPENDED", adminReviewNotes: note, suspendedReason: note },
    });
    await prisma.retreat.updateMany({
      where: { organizerId },
      data: { isListed: false, status: "SUSPENDED" },
    });
  } else if (decision === "PENDING_REVIEW") {
    await prisma.organizerProfile.update({
      where: { id: organizerId },
      data: { status: "PENDING_REVIEW", adminReviewNotes: note },
    });
  } else if (decision === "DRAFT") {
    await prisma.organizerProfile.update({
      where: { id: organizerId },
      data: { status: "DRAFT", adminReviewNotes: note },
    });
  } else {
    return { error: "Choose a valid organizer status." };
  }

  await prisma.organizerApplication.updateMany({
    where: { organizerId },
    data: {
      status:
        decision === "APPROVED"
          ? "APPROVED"
          : decision === "REJECTED"
            ? "REJECTED"
            : "SUBMITTED",
      adminNote: note,
      reviewedAt: new Date(),
      reviewedById: session.user.id,
    },
  });

  await writeAudit({
    actorId: session.user.id,
    action: `organizer.${decision.toLowerCase()}`,
    entity: "OrganizerProfile",
    entityId: organizerId,
    metadata: { note },
  });
  revalidatePath("/admin/organizers");
  revalidatePath(`/admin/organizers/${organizerId}`);
  return { ok: true };
}

export async function saveOrganizerAdmin(organizerId: string, formData: FormData) {
  const session = await admin();
  await prisma.organizerProfile.update({
    where: { id: organizerId },
    data: {
      displayName: sanitizeText(String(formData.get("displayName") || ""), 160),
      bio: sanitizeOptional(formData.get("bio"), 4000),
      locationLabel: sanitizeText(String(formData.get("locationLabel") || "Tamraght, Morocco"), 160),
      contactEmail: sanitizeOptional(formData.get("contactEmail"), 160),
      phone: sanitizeOptional(formData.get("phone"), 40),
      whatsapp: sanitizeOptional(formData.get("whatsapp"), 40),
      website: sanitizeOptional(formData.get("website"), 200),
      instagram: sanitizeOptional(formData.get("instagram"), 80),
      facebook: sanitizeOptional(formData.get("facebook"), 80),
      adminReviewNotes: sanitizeOptional(formData.get("adminReviewNotes"), 4000),
    },
  });
  const logo = formData.get("logo");
  if (logo instanceof File && logo.size > 0) {
    const stored = await saveUpload(logo, "public-images");
    await prisma.organizerImage.create({
      data: {
        organizerId,
        storageKey: stored.storageKey,
        role: "LOGO",
        alt: "Organizer logo",
        sortOrder: 0,
      },
    });
  }
  const gallery = formData.get("gallery");
  if (gallery instanceof File && gallery.size > 0) {
    const stored = await saveUpload(gallery, "public-images");
    await prisma.organizerImage.create({
      data: {
        organizerId,
        storageKey: stored.storageKey,
        role: "GALLERY",
        alt: "Organizer gallery",
        sortOrder: 1,
      },
    });
  }
  await writeAudit({
    actorId: session.user.id,
    action: "organizer.updated",
    entity: "OrganizerProfile",
    entityId: organizerId,
  });
  revalidatePath("/admin/organizers");
  revalidatePath(`/admin/organizers/${organizerId}`);
  return { ok: true };
}

export async function adminCreateRetreat(formData: FormData) {
  const session = await admin();
  const organizerId = String(formData.get("organizerId") || "");
  const title = sanitizeText(String(formData.get("title") || ""), 160);
  if (!organizerId || !title) return { error: "Organizer and title are required." };
  const organizer = await prisma.organizerProfile.findUnique({ where: { id: organizerId } });
  if (!organizer) return { error: "Organizer not found" };
  const slug = await uniqueSlug(slugify(title));
  const categoryIds = parseCategoryIds(formData);
  if (!categoryIds.length) return { error: "Select at least one category." };
  const retreat = await prisma.retreat.create({
    data: {
      organizerId,
      title,
      slug,
      shortDescription: sanitizeOptional(formData.get("shortDescription"), 280),
      fullDescription: sanitizeOptional(formData.get("fullDescription"), 12000),
      locationLabel: sanitizeText(String(formData.get("locationLabel") || "Tamraght, Morocco"), 160),
      languages: String(formData.get("languages") || "English")
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
      status: "DRAFT",
      bookingMode: "REQUEST",
      listingFeeExempt: true,
      listingFeeExemptReason: "MVP admin-created listing",
    },
  });
  const assigned = await setRetreatCategories(retreat.id, categoryIds);
  if ("error" in assigned) return assigned;
  await writeAudit({
    actorId: session.user.id,
    action: "retreat.created_admin",
    entity: "Retreat",
    entityId: retreat.id,
  });
  redirect(`/admin/retreats/${retreat.id}`);
}

async function uniqueSlug(base: string) {
  let slug = base;
  let i = 1;
  while (await prisma.retreat.findUnique({ where: { slug } })) {
    slug = `${base}-${i++}`;
  }
  return slug;
}

export async function adminSaveRetreat(retreatId: string, formData: FormData) {
  const session = await admin();
  const title = sanitizeText(String(formData.get("title") || ""), 160);
  if (!title) return { error: "Title is required." };
  const inclusions = String(formData.get("inclusions") || "")
    .split("\n")
    .map((line) => sanitizeText(line, 160))
    .filter(Boolean);
  const exclusions = String(formData.get("exclusions") || "")
    .split("\n")
    .map((line) => sanitizeText(line, 160))
    .filter(Boolean);

  const assigned = await setRetreatCategories(retreatId, parseCategoryIds(formData));
  if ("error" in assigned) return assigned;
  await prisma.retreat.update({
    where: { id: retreatId },
    data: {
      title,
      shortDescription: sanitizeOptional(formData.get("shortDescription"), 280),
      fullDescription: sanitizeOptional(formData.get("fullDescription"), 12000),
      locationLabel: sanitizeText(String(formData.get("locationLabel") || "Tamraght, Morocco"), 160),
      languages: String(formData.get("languages") || "")
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
      groupSizeMin: formData.get("groupSizeMin") ? Number(formData.get("groupSizeMin")) : null,
      groupSizeMax: formData.get("groupSizeMax") ? Number(formData.get("groupSizeMax")) : null,
      reviewNotes: sanitizeOptional(formData.get("reviewNotes"), 4000),
    },
  });
  await prisma.retreatInclusion.deleteMany({ where: { retreatId } });
  if (inclusions.length) {
    await prisma.retreatInclusion.createMany({
      data: inclusions.map((label) => ({ retreatId, label })),
    });
  }
  await prisma.retreatExclusion.deleteMany({ where: { retreatId } });
  if (exclusions.length) {
    await prisma.retreatExclusion.createMany({
      data: exclusions.map((label) => ({ retreatId, label })),
    });
  }
  const image = formData.get("cover");
  if (image instanceof File && image.size > 0) {
    const stored = await saveUpload(image, "public-images");
    await prisma.retreatImage.create({
      data: { retreatId, storageKey: stored.storageKey, role: "COVER", alt: title },
    });
  }
  const gallery = formData.get("gallery");
  if (gallery instanceof File && gallery.size > 0) {
    const stored = await saveUpload(gallery, "public-images");
    await prisma.retreatImage.create({
      data: { retreatId, storageKey: stored.storageKey, role: "GALLERY", alt: title },
    });
  }
  await writeAudit({
    actorId: session.user.id,
    action: "retreat.updated_admin",
    entity: "Retreat",
    entityId: retreatId,
  });
  revalidatePath(`/admin/retreats/${retreatId}`);
  revalidatePath("/admin/retreats");
  return { ok: true };
}

export async function adminModerateRetreat(retreatId: string, formData: FormData) {
  const session = await admin();
  const decision = String(formData.get("decision") || "");
  const note = sanitizeOptional(formData.get("note"), 4000);
  const retreat = await prisma.retreat.findUnique({
    where: { id: retreatId },
    include: { organizer: true },
  });
  if (!retreat) return { error: "Retreat not found" };

  if (decision === "APPROVE") {
    if (retreat.organizer.status !== "APPROVED") {
      return { error: "Approve the organizer before publishing a listing." };
    }
    await publishRetreat(retreatId, session.user.id, true);
    await prisma.retreat.update({
      where: { id: retreatId },
      data: { reviewNotes: note, listingFeeExempt: true },
    });
  } else if (decision === "REJECT") {
    await prisma.retreat.update({
      where: { id: retreatId },
      data: {
        status: "REJECTED",
        isListed: false,
        editorialApproved: false,
        reviewNotes: note,
        reviewedAt: new Date(),
        reviewedById: session.user.id,
      },
    });
  } else if (decision === "PENDING") {
    await prisma.retreat.update({
      where: { id: retreatId },
      data: {
        status: "PENDING_REVIEW",
        isListed: false,
        reviewNotes: note,
        submittedAt: new Date(),
      },
    });
  } else if (decision === "ARCHIVE") {
    await prisma.retreat.update({
      where: { id: retreatId },
      data: { status: "ARCHIVED", isListed: false, reviewNotes: note },
    });
  } else if (decision === "SUSPEND") {
    await prisma.retreat.update({
      where: { id: retreatId },
      data: { status: "SUSPENDED", isListed: false, reviewNotes: note },
    });
  } else {
    return { error: "Choose a valid listing decision." };
  }

  await writeAudit({
    actorId: session.user.id,
    action: `retreat.${decision.toLowerCase()}`,
    entity: "Retreat",
    entityId: retreatId,
    metadata: { note },
  });
  revalidatePath("/admin/retreats");
  revalidatePath(`/admin/retreats/${retreatId}`);
  revalidatePath("/retreats");
  return { ok: true };
}
