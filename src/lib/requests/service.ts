import { z } from "zod";
import { prisma } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import { dispatchEmail } from "@/lib/email/dispatch";
import { notifyUser } from "@/lib/notify";
import { env } from "@/lib/env";
import { formatDateRange } from "@/lib/format";
import { nextRequestRef } from "@/lib/refs";
import { retreatPublicUrl } from "@/lib/email/booking-contact";
import { listedWhere } from "@/lib/catalogue";
import { isEditionRequestable, syncExpiredAvailability } from "@/lib/availability";
import { OPEN_REQUEST_STATUSES, isRequestStatus, type RequestStatus } from "@/lib/requests/status";
import { ANIMAL_WELFARE_STATEMENTS } from "@/lib/animal-welfare";

const DUPLICATE_WINDOW_MS = 24 * 60 * 60 * 1000;

export const requestInputSchema = z.object({
  retreatId: z.string().min(1),
  editionId: z.string().min(1),
  guests: z.coerce.number().int().min(1).max(30),
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(160),
  country: z.string().trim().min(2).max(80),
  whatsapp: z.string().trim().min(6).max(40),
  notes: z.string().trim().max(4000).optional().or(z.literal("")),
  termsAccepted: z
    .boolean()
    .refine((value) => value === true, "Accept the terms to send a request."),
  animalWelfareAccepted: z
    .boolean()
    .refine((value) => value === true, "Confirm the animal-welfare terms to send a request."),
});

export type SubmitRequestInput = z.infer<typeof requestInputSchema> & {
  userId: string;
};

export async function submitRetreatRequest(input: SubmitRequestInput) {
  await syncExpiredAvailability();
  const parsed = requestInputSchema.parse({
    ...input,
    termsAccepted: input.termsAccepted,
    animalWelfareAccepted: input.animalWelfareAccepted,
  });

  const retreat = await prisma.retreat.findFirst({
    where: { id: parsed.retreatId, ...listedWhere() },
    include: {
      organizer: true,
      editions: { include: { pricingOptions: { orderBy: { sortOrder: "asc" } } } },
    },
  });
  if (!retreat) {
    throw new Error("This retreat is not open for requests.");
  }
  if (retreat.organizer.status !== "APPROVED") {
    throw new Error("This retreat is not open for requests.");
  }

  const edition = retreat.editions.find((item) => item.id === parsed.editionId);
  if (!edition || !isEditionRequestable(edition)) {
    throw new Error("Choose a current available date.");
  }
  if (parsed.guests > edition.remainingSpots) {
    throw new Error(`Only ${edition.remainingSpots} places remain on this date.`);
  }
  if (edition.totalSpots && parsed.guests > edition.totalSpots) {
    throw new Error("Participant count exceeds the group size.");
  }

  const since = new Date(Date.now() - DUPLICATE_WINDOW_MS);
  const duplicate = await prisma.enquiry.findFirst({
    where: {
      createdAt: { gte: since },
      status: { in: OPEN_REQUEST_STATUSES },
      OR: [
        { userId: input.userId, editionId: edition.id },
        { email: parsed.email.toLowerCase(), retreatId: retreat.id, editionId: edition.id },
      ],
    },
    select: { publicRef: true },
  });
  if (duplicate) {
    throw new Error(
      `You already have an open request ${duplicate.publicRef} for these dates. Wait 24 hours or use that request.`,
    );
  }

  const publicRef = await nextRequestRef();
  const now = new Date();
  const option = edition.pricingOptions[0];
  const request = await prisma.enquiry.create({
    data: {
      publicRef,
      retreatId: retreat.id,
      editionId: edition.id,
      pricingOptionId: option?.id,
      organizerId: retreat.organizerId,
      userId: input.userId,
      name: parsed.name,
      email: parsed.email.toLowerCase(),
      phone: parsed.whatsapp,
      country: parsed.country,
      whatsapp: parsed.whatsapp,
      guests: parsed.guests,
      selectedRoom: option?.name,
      datesLabel: formatDateRange(edition.startDate, edition.endDate),
      retreatUrl: retreatPublicUrl(retreat.slug),
      message: parsed.notes || "Request submitted from the retreat page.",
      status: "NEW",
      termsAcceptedAt: now,
      animalWelfareAcceptedAt: now,
      duplicateKey: `${input.userId}:${edition.id}`,
    },
  });

  await writeAudit({
    actorId: input.userId,
    action: "request.submitted",
    entity: "Enquiry",
    entityId: request.id,
    metadata: { publicRef, retreatId: retreat.id },
  });

  await dispatchEmail({
    template: "request_received",
    to: parsed.email,
    subject: `Request received · ${publicRef}`,
    entity: "Enquiry",
    entityId: request.id,
    idempotencyKey: `request-${request.id}`,
    html: `<p>We received your request ${publicRef} for ${retreat.title}. This is not a booking and not a confirmation of availability or payment. You can follow the status in your account.</p>`,
  });
  await dispatchEmail({
    template: "request_received_admin",
    to: env.adminEmail,
    subject: `New retreat request · ${publicRef}`,
    entity: "Enquiry",
    entityId: request.id,
    idempotencyKey: `request-admin-${request.id}`,
    html: `<p>${parsed.name} requested ${retreat.title} (${parsed.guests} guests). Status stays New until an admin updates it. Email does not confirm the request.</p>`,
  });

  const admins = await prisma.user.findMany({
    where: { isAdmin: true, status: "ACTIVE" },
    select: { id: true },
  });
  await Promise.all([
    notifyUser({
      userId: retreat.organizer.userId,
      type: "request",
      title: "New guest request",
      body: `${publicRef} · ${retreat.title}`,
      href: `/host/requests/${request.id}`,
    }),
    ...admins.map((admin) =>
      notifyUser({
        userId: admin.id,
        type: "request",
        title: "New retreat request",
        body: `${publicRef} · ${retreat.title}`,
        href: `/admin/requests/${request.id}`,
      }),
    ),
  ]);

  return request;
}

export async function updateRequestStatus(input: {
  requestId: string;
  actorId: string;
  status: RequestStatus;
  adminNotes?: string | null;
}) {
  if (!isRequestStatus(input.status)) {
    throw new Error("Invalid request status.");
  }
  const request = await prisma.enquiry.findUnique({
    where: { id: input.requestId },
    include: { retreat: true, user: true, organizer: { select: { userId: true } } },
  });
  if (!request) throw new Error("Request not found.");

  const updated = await prisma.enquiry.update({
    where: { id: input.requestId },
    data: {
      status: input.status,
      adminNotes: input.adminNotes ?? request.adminNotes,
    },
  });

  await writeAudit({
    actorId: input.actorId,
    action: `request.status.${input.status.toLowerCase()}`,
    entity: "Enquiry",
    entityId: request.id,
    metadata: { status: input.status },
  });

  if (request.userId) {
    await notifyUser({
      userId: request.userId,
      type: "request",
      title: "Request update",
      body: `${request.publicRef} is now ${input.status.replaceAll("_", " ").toLowerCase()}.`,
      href: `/account/requests/${request.id}`,
    });
  }
  if (request.organizer.userId) {
    await notifyUser({
      userId: request.organizer.userId,
      type: "request",
      title: "Request update",
      body: `${request.publicRef} is now ${input.status.replaceAll("_", " ").toLowerCase()}.`,
      href: `/host/requests/${request.id}`,
    });
  }

  if (request.email) {
    await dispatchEmail({
      template: "request_status",
      to: request.email,
      subject: `Request ${request.publicRef} update`,
      entity: "Enquiry",
      entityId: request.id,
      idempotencyKey: `request-status-${request.id}-${input.status}-${Date.now()}`,
      html: `<p>Your request ${request.publicRef} for ${request.retreat.title} is now ${input.status.replaceAll("_", " ").toLowerCase()}. This message is not a payment confirmation.</p>`,
    });
  }

  void ANIMAL_WELFARE_STATEMENTS;
  return updated;
}
