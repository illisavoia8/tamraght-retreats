"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { sanitizeOptional, sanitizeText, slugify } from "@/lib/sanitize";
import { writeAudit } from "@/lib/audit";
import { dispatchEmail } from "@/lib/email/dispatch";
import { notifyUser } from "@/lib/notify";
import { saveUpload } from "@/lib/uploads";
import { env } from "@/lib/env";
import { ORGANIZER_COMMERCIAL_AGREEMENT_VERSION } from "@/lib/payments/copy";

export async function submitOrganizerApplication(formData: FormData) {
  const session = await requireSession();
  if (!session) return { error: "Sign in required" };

  const contactName = sanitizeText(String(formData.get("contactName") || session.user.name), 120);
  const organizationName = sanitizeText(String(formData.get("organizationName") || ""), 160);
  const presentation = sanitizeText(String(formData.get("presentation") || ""), 4000);
  if (!organizationName || presentation.length < 20) {
    return { error: "Organisation name and a short presentation are required." };
  }
  if (!formData.get("acceptTerms")) {
    return { error: "Accept the organizer terms to continue." };
  }

  const existing = await prisma.organizerApplication.findUnique({
    where: { userId: session.user.id },
  });

  const payload = {
    contactName,
    organizationName,
    email: session.user.email,
    phone: sanitizeOptional(formData.get("phone"), 40),
    location: sanitizeOptional(formData.get("location"), 120),
    legalName: sanitizeOptional(formData.get("legalName"), 160),
    ice: sanitizeOptional(formData.get("ice"), 40),
    rc: sanitizeOptional(formData.get("rc"), 40),
    taxId: sanitizeOptional(formData.get("taxId"), 40),
    website: sanitizeOptional(formData.get("website"), 200),
    instagram: sanitizeOptional(formData.get("instagram"), 80),
    presentation,
    relevantExperience: sanitizeOptional(formData.get("experience"), 4000),
    acceptedTermsAt: new Date(),
    status: "SUBMITTED" as const,
    submittedAt: new Date(),
  };

  const application = existing
    ? await prisma.organizerApplication.update({
        where: { id: existing.id },
        data: payload,
      })
    : await prisma.organizerApplication.create({
        data: { userId: session.user.id, ...payload },
      });

  const file = formData.get("document");
  if (file instanceof File && file.size > 0) {
    const stored = await saveUpload(file, "private-docs");
    await prisma.organizerDocument.create({
      data: {
        applicationId: application.id,
        storageKey: stored.storageKey,
        originalName: stored.originalName,
        mimeType: stored.mimeType,
        sizeBytes: stored.sizeBytes,
        visibility: "PRIVATE",
      },
    });
  }

  await writeAudit({
    actorId: session.user.id,
    action: "application.submitted",
    entity: "OrganizerApplication",
    entityId: application.id,
  });
  await dispatchEmail({
    template: "application_submitted",
    to: session.user.email,
    subject: "Organizer application received",
    entity: "OrganizerApplication",
    entityId: application.id,
    idempotencyKey: `application-${application.id}-${application.submittedAt?.toISOString()}`,
    html: `<p>We received your organizer application for ${organizationName}. Editorial review is separate from any later listing fee.</p>`,
  });
  await dispatchEmail({
    template: "application_submitted",
    to: env.adminEmail,
    subject: `New organizer application · ${organizationName}`,
    entity: "OrganizerApplication",
    entityId: application.id,
    idempotencyKey: `application-admin-${application.id}`,
    html: `<p>${organizationName} applied to list retreats.</p>`,
  });

  revalidatePath("/become-an-organizer");
  revalidatePath("/host");
  return { ok: true };
}

export async function createRetreatDraft() {
  const session = await requireSession();
  if (!session) return { error: "Sign in required" };
  const organizer = await prisma.organizerProfile.findUnique({
    where: { userId: session.user.id },
  });
  if (!organizer || organizer.status !== "APPROVED") {
    return { error: "An approved organizer profile is required." };
  }

  const title = "Untitled retreat";
  const slug = await uniqueSlug(slugify(title));
  const retreat = await prisma.retreat.create({
    data: {
      organizerId: organizer.id,
      title,
      slug,
      status: "DRAFT",
      autoRenew: false,
    },
  });
  await writeAudit({
    actorId: session.user.id,
    action: "retreat.created",
    entity: "Retreat",
    entityId: retreat.id,
  });
  redirect(`/host/retreats/${retreat.id}`);
}

async function uniqueSlug(base: string) {
  let slug = base;
  let i = 1;
  while (await prisma.retreat.findUnique({ where: { slug } })) {
    slug = `${base}-${i++}`;
  }
  return slug;
}

export async function saveRetreatStep(retreatId: string, step: number, formData: FormData) {
  const session = await requireSession();
  if (!session) return { error: "Sign in required" };
  const organizer = await prisma.organizerProfile.findUnique({ where: { userId: session.user.id } });
  if (!organizer) return { error: "Forbidden" };
  const retreat = await prisma.retreat.findFirst({
    where: { id: retreatId, organizerId: organizer.id },
  });
  if (!retreat) return { error: "Retreat not found" };
  if (["PUBLISHED", "IN_REVIEW", "SUBMITTED"].includes(retreat.status) && step < 99) {
    // drafts and changes-requested remain editable
    if (retreat.status === "PUBLISHED" || retreat.status === "SUBMITTED" || retreat.status === "IN_REVIEW") {
      if (retreat.status !== "CHANGES_REQUESTED" && retreat.status !== "DRAFT") {
        return { error: "Submit a revision after this listing is in review or published." };
      }
    }
  }

  if (step === 1) {
    const title = sanitizeText(String(formData.get("title") || ""), 160);
    if (!title) return { error: "Title is required" };
    await prisma.retreat.update({
      where: { id: retreatId },
      data: {
        title,
        slug: retreat.slug.startsWith("untitled") ? await uniqueSlug(slugify(title)) : retreat.slug,
        shortDescription: sanitizeOptional(formData.get("shortDescription"), 280),
        categoryId: sanitizeOptional(formData.get("categoryId"), 40),
        locationLabel: sanitizeText(String(formData.get("locationLabel") || "Tamraght, Morocco"), 160),
        languages: String(formData.get("languages") || "en")
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean),
        level: (String(formData.get("level") || "ALL_LEVELS") as never) || "ALL_LEVELS",
        wizardStep: Math.max(retreat.wizardStep, 2),
      },
    });
  }

  if (step === 2) {
    await prisma.retreat.update({
      where: { id: retreatId },
      data: {
        fullDescription: sanitizeOptional(formData.get("fullDescription"), 12000),
        audience: sanitizeOptional(formData.get("audience"), 800),
        wizardStep: Math.max(retreat.wizardStep, 3),
      },
    });
    await prisma.retreatHighlight.deleteMany({ where: { retreatId } });
    const highlights = String(formData.get("highlights") || "")
      .split("\n")
      .map((line) => sanitizeText(line, 160))
      .filter(Boolean);
    if (highlights.length) {
      await prisma.retreatHighlight.createMany({
        data: highlights.map((label, sortOrder) => ({ retreatId, label, sortOrder })),
      });
    }
  }

  if (step === 3) {
    await prisma.retreatProgramActivity.deleteMany({
      where: { day: { retreatId } },
    });
    await prisma.retreatProgramDay.deleteMany({ where: { retreatId } });
    const days = Number(formData.get("dayCount") || 0);
    for (let dayNumber = 1; dayNumber <= Math.min(days, 21); dayNumber += 1) {
      const title = sanitizeText(String(formData.get(`dayTitle_${dayNumber}`) || `Day ${dayNumber}`), 160);
      const description = sanitizeOptional(formData.get(`dayBody_${dayNumber}`), 4000);
      await prisma.retreatProgramDay.create({
        data: { retreatId, dayNumber, title, description },
      });
    }
    await prisma.retreat.update({
      where: { id: retreatId },
      data: { wizardStep: Math.max(retreat.wizardStep, 4) },
    });
  }

  if (step === 4) {
    await prisma.retreat.update({
      where: { id: retreatId },
      data: {
        mealPlan: String(formData.get("mealPlan") || "FULL_BOARD") as never,
        roomStyle: String(formData.get("roomStyle") || "MIXED") as never,
        transferIncluded: formData.get("transferIncluded") === "on",
        transferNotes: sanitizeOptional(formData.get("transferNotes"), 800),
        wizardStep: Math.max(retreat.wizardStep, 5),
      },
    });
    await prisma.retreatRoom.deleteMany({ where: { retreatId } });
    const roomCount = Number(formData.get("roomCount") || 0);
    for (let i = 1; i <= Math.min(roomCount, 12); i += 1) {
      const name = sanitizeText(String(formData.get(`roomName_${i}`) || ""), 80);
      if (!name) continue;
      await prisma.retreatRoom.create({
        data: {
          retreatId,
          name,
          occupancy: Number(formData.get(`roomOccupancy_${i}`) || 2),
          description: sanitizeOptional(formData.get(`roomDesc_${i}`), 400),
          sortOrder: i,
        },
      });
    }
  }

  if (step === 5) {
    const start = String(formData.get("startDate") || "");
    const end = String(formData.get("endDate") || "");
    const spots = Number(formData.get("totalSpots") || 0);
    const price = Math.round(Number(formData.get("price") || 0) * 100);
    if (!start || !end || spots < 1 || price < 1) {
      return { error: "Departure dates, spots and a price are required." };
    }
    const startDate = new Date(`${start}T00:00:00.000Z`);
    const endDate = new Date(`${end}T00:00:00.000Z`);
    const days = Math.max(1, Math.round((endDate.getTime() - startDate.getTime()) / 86400000) + 1);
    await prisma.retreatEdition.deleteMany({ where: { retreatId } });
    const edition = await prisma.retreatEdition.create({
      data: {
        retreatId,
        startDate,
        endDate,
        days,
        nights: Math.max(0, days - 1),
        totalSpots: spots,
        remainingSpots: spots,
        status: "SCHEDULED",
      },
    });
    const rooms = await prisma.retreatRoom.findMany({ where: { retreatId } });
    await prisma.pricingOption.create({
      data: {
        editionId: edition.id,
        roomId: rooms[0]?.id,
        name: sanitizeText(String(formData.get("roomPriceName") || rooms[0]?.name || "Shared room"), 80),
        occupancy: Number(formData.get("occupancy") || rooms[0]?.occupancy || 2),
        priceAmount: price,
        currency: String(formData.get("currency") || "EUR"),
        priceBasis: String(formData.get("priceBasis") || "PER_PERSON") as never,
        spots,
        remainingSpots: spots,
      },
    });
    await prisma.retreat.update({
      where: { id: retreatId },
      data: { wizardStep: Math.max(retreat.wizardStep, 6) },
    });
  }

  if (step === 6) {
    await prisma.retreatExtra.deleteMany({ where: { retreatId } });
    const extraCount = Number(formData.get("extraCount") || 0);
    for (let i = 1; i <= Math.min(extraCount, 12); i += 1) {
      const name = sanitizeText(String(formData.get(`extraName_${i}`) || ""), 80);
      if (!name) continue;
      await prisma.retreatExtra.create({
        data: {
          retreatId,
          name,
          description: sanitizeOptional(formData.get(`extraDesc_${i}`), 400),
          priceAmount: Math.round(Number(formData.get(`extraPrice_${i}`) || 0) * 100),
          perPerson: formData.get(`extraPerPerson_${i}`) !== "off",
          commissionable: formData.get(`extraCommissionable_${i}`) !== "off",
          sortOrder: i,
        },
      });
    }
    await prisma.retreatInclusion.deleteMany({ where: { retreatId } });
    const inclusions = String(formData.get("inclusions") || "")
      .split("\n")
      .map((line) => sanitizeText(line, 160))
      .filter(Boolean);
    if (inclusions.length) {
      await prisma.retreatInclusion.createMany({
        data: inclusions.map((label) => ({ retreatId, label })),
      });
    }
    await prisma.retreat.update({
      where: { id: retreatId },
      data: { wizardStep: Math.max(retreat.wizardStep, 7) },
    });
  }

  if (step === 7) {
    const image = formData.get("cover");
    if (image instanceof File && image.size > 0) {
      const stored = await saveUpload(image, "public-images");
      await prisma.retreatImage.create({
        data: {
          retreatId,
          storageKey: stored.storageKey,
          role: "COVER",
          alt: retreat.title,
        },
      });
    }
    const doc = formData.get("attachment");
    if (doc instanceof File && doc.size > 0) {
      const stored = await saveUpload(doc, "private-docs");
      await prisma.retreatDocument.create({
        data: {
          retreatId,
          storageKey: stored.storageKey,
          originalName: stored.originalName,
          mimeType: stored.mimeType,
          sizeBytes: stored.sizeBytes,
          visibility: "PRIVATE",
        },
      });
    }
    await prisma.retreat.update({
      where: { id: retreatId },
      data: { wizardStep: Math.max(retreat.wizardStep, 8) },
    });
  }

  if (step === 8) {
    await prisma.retreat.update({
      where: { id: retreatId },
      data: {
        cancellationType: String(formData.get("cancellationType") || "FLEXIBLE") as never,
        conditions: sanitizeOptional(formData.get("conditions"), 4000),
        bookingMode: String(formData.get("bookingMode") || "REQUEST") as never,
        paymentSchedule: String(formData.get("paymentSchedule") || "FULL") as never,
        depositPercent: formData.get("depositPercent")
          ? Number(formData.get("depositPercent"))
          : null,
        balanceDueDaysBefore: formData.get("balanceDueDaysBefore")
          ? Number(formData.get("balanceDueDaysBefore"))
          : null,
        requestPayByHours: Number(formData.get("requestPayByHours") || 48),
        instantPayByHours: Number(formData.get("instantPayByHours") || 24),
        wizardStep: Math.max(retreat.wizardStep, 9),
      },
    });
  }

  if (step === 9) {
    if (!formData.get("acceptCommission")) {
      return { error: "You must accept the commission conditions to submit." };
    }
    await prisma.retreat.update({
      where: { id: retreatId },
      data: {
        commissionAcceptedAt: new Date(),
        commissionAcceptedByName: session.user.name,
        commercialAgreementVersion: ORGANIZER_COMMERCIAL_AGREEMENT_VERSION,
        twoSharePathEnabled: Boolean(organizer.commercialAgreementAcceptedAt),
        autoRenew: false,
        wizardStep: 10,
      },
    });
    if (formData.get("acceptCommercialAgreement")) {
      await prisma.organizerProfile.update({
        where: { id: organizer.id },
        data: {
          commercialAgreementVersion: ORGANIZER_COMMERCIAL_AGREEMENT_VERSION,
          commercialAgreementAcceptedAt: new Date(),
          commercialAgreementAcceptedByUserId: session.user.id,
          commercialAgreementAcceptedByName: session.user.name,
        },
      });
    }
  }

  revalidatePath(`/host/retreats/${retreatId}`);
  return { ok: true };
}

export async function submitRetreat(retreatId: string) {
  const session = await requireSession();
  if (!session) return { error: "Sign in required" };
  const organizer = await prisma.organizerProfile.findUnique({ where: { userId: session.user.id } });
  if (!organizer) return { error: "Forbidden" };
  const retreat = await prisma.retreat.findFirst({
    where: { id: retreatId, organizerId: organizer.id },
    include: { editions: { include: { pricingOptions: true } } },
  });
  if (!retreat) return { error: "Retreat not found" };
  if (!retreat.editions.length || !retreat.editions[0]?.pricingOptions.length) {
    return { error: "Add at least one departure and price before submitting." };
  }
  if (!retreat.commissionAcceptedAt) {
    return { error: "Accept the commission conditions first." };
  }

  const version = (await prisma.retreatRevision.count({ where: { retreatId } })) + 1;
  await prisma.retreatRevision.create({
    data: {
      retreatId,
      version,
      snapshot: { title: retreat.title, submittedAt: new Date().toISOString() },
      status: "PENDING",
    },
  });
  await prisma.retreat.update({
    where: { id: retreatId },
    data: { status: "SUBMITTED", submittedAt: new Date() },
  });
  await writeAudit({
    actorId: session.user.id,
    action: "retreat.submitted",
    entity: "Retreat",
    entityId: retreatId,
  });
  await dispatchEmail({
    template: "retreat_submitted",
    to: session.user.email,
    subject: `Retreat submitted · ${retreat.title}`,
    entity: "Retreat",
    entityId: retreatId,
    idempotencyKey: `retreat-submit-${retreatId}-${version}`,
    html: `<p>${retreat.title} was submitted for editorial review. Paying a listing fee does not approve the listing.</p>`,
  });
  await notifyUser({
    userId: session.user.id,
    type: "retreat",
    title: "Retreat submitted",
    body: retreat.title,
    href: `/host/retreats/${retreatId}`,
  });
  revalidatePath("/host");
  return { ok: true };
}

export async function acceptCommercialAgreement(_formData?: FormData) {
  const session = await requireSession();
  if (!session) return { error: "Sign in required" };
  const organizer = await prisma.organizerProfile.findUnique({ where: { userId: session.user.id } });
  if (!organizer) return { error: "Forbidden" };
  await prisma.organizerProfile.update({
    where: { id: organizer.id },
    data: {
      commercialAgreementVersion: ORGANIZER_COMMERCIAL_AGREEMENT_VERSION,
      commercialAgreementAcceptedAt: new Date(),
      commercialAgreementAcceptedByUserId: session.user.id,
      commercialAgreementAcceptedByName: session.user.name,
    },
  });
  await writeAudit({
    actorId: session.user.id,
    action: "organizer.commercial_agreement_accepted",
    entity: "OrganizerProfile",
    entityId: organizer.id,
    metadata: { version: ORGANIZER_COMMERCIAL_AGREEMENT_VERSION },
  });
  revalidatePath("/host/finance");
  revalidatePath("/become-an-organizer");
  return { ok: true };
}
