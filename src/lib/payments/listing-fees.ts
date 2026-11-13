import { ListingFeeStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getCommercialConfig } from "@/lib/settings";
import { writeAudit } from "@/lib/audit";

export type ListingFeeQuote = {
  amountCents: number | null;
  currency: string;
  publicationDays: number;
  autoRenew: boolean;
  exempt: boolean;
  exemptionReason?: string | null;
  defined: boolean;
  collectionEnabled: boolean;
  rejectedFeeTreatment: string;
  conditions: string;
  source: "retreat-exemption" | "organizer" | "global" | "unset";
};

export async function quoteListingFee(input: {
  organizerId: string;
  retreatId?: string;
  listingFeeExempt?: boolean;
  listingFeeExemptReason?: string | null;
  publicationDays?: number | null;
}): Promise<ListingFeeQuote> {
  const config = await getCommercialConfig();
  const override = await prisma.organizerListingFeeOverride.findUnique({
    where: { organizerId: input.organizerId },
  });

  if (input.listingFeeExempt || override?.exempt) {
    return {
      amountCents: 0,
      currency: override?.currency || config.listingFeeCurrency,
      publicationDays: input.publicationDays ?? override?.publicationDays ?? config.listingPublicationDays,
      autoRenew: false,
      exempt: true,
      exemptionReason: input.listingFeeExemptReason || override?.reason || "Exemption recorded",
      defined: true,
      collectionEnabled: false,
      rejectedFeeTreatment: config.listingFeeIfRejected,
      conditions: config.listingFeeConditions,
      source: input.listingFeeExempt ? "retreat-exemption" : "organizer",
    };
  }

  const amount =
    override?.amountCents !== null && override?.amountCents !== undefined
      ? override.amountCents
      : config.listingFeeAmountCents;
  const defined = amount !== null;

  return {
    amountCents: amount,
    currency: override?.currency || config.listingFeeCurrency,
    publicationDays: input.publicationDays ?? override?.publicationDays ?? config.listingPublicationDays,
    autoRenew: false,
    exempt: false,
    defined,
    collectionEnabled: defined && (amount ?? 0) > 0,
    rejectedFeeTreatment: config.listingFeeIfRejected,
    conditions: config.listingFeeConditions,
    source: override?.amountCents !== null && override?.amountCents !== undefined ? "organizer" : defined ? "global" : "unset",
  };
}

export async function currentListingPublication(retreatId: string) {
  return prisma.listingPublication.findFirst({
    where: { retreatId },
    orderBy: { createdAt: "desc" },
  });
}

export function listingFeeSatisfied(status: ListingFeeStatus | undefined | null) {
  return status === "PAID" || status === "EXEMPT" || status === "WAIVED" || status === "NOT_REQUIRED";
}

export async function ensureListingPublication(retreatId: string, actorId?: string) {
  const retreat = await prisma.retreat.findUnique({
    where: { id: retreatId },
    include: { organizer: { include: { listingFeeOverride: true } } },
  });
  if (!retreat) throw new Error("Retreat not found");

  const existing = await currentListingPublication(retreatId);
  if (existing && ["DUE", "PAID", "EXEMPT", "WAIVED"].includes(existing.status)) {
    return existing;
  }

  const quote = await quoteListingFee({
    organizerId: retreat.organizerId,
    retreatId,
    listingFeeExempt: retreat.listingFeeExempt,
    listingFeeExemptReason: retreat.listingFeeExemptReason,
    publicationDays: retreat.publicationDays,
  });

  const status: ListingFeeStatus = quote.exempt
    ? "EXEMPT"
    : !quote.defined || (quote.amountCents ?? 0) === 0
      ? quote.defined
        ? "NOT_REQUIRED"
        : "DUE"
      : "DUE";

  const row = await prisma.listingPublication.create({
    data: {
      retreatId,
      organizerId: retreat.organizerId,
      amountCents: quote.amountCents ?? 0,
      currency: quote.currency,
      status,
      publicationDays: quote.publicationDays,
      autoRenew: false,
      exemptionReason: quote.exemptionReason,
      rejectedFeeTreatment: quote.rejectedFeeTreatment,
      conditionsSnapshot: {
        durationDays: quote.publicationDays,
        conditions: quote.conditions,
        rejectedFeeTreatment: quote.rejectedFeeTreatment,
        payingDoesNotApprove: true,
        autoRenew: false,
      },
    },
  });

  await writeAudit({
    actorId,
    action: "listing_publication.created",
    entity: "ListingPublication",
    entityId: row.id,
    metadata: { retreatId, status },
  });

  return row;
}

export async function activateListingPeriod(publicationId: string) {
  const row = await prisma.listingPublication.findUnique({ where: { id: publicationId } });
  if (!row) throw new Error("Listing publication not found");
  const start = new Date();
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + row.publicationDays);
  return prisma.listingPublication.update({
    where: { id: publicationId },
    data: { periodStart: start, periodEnd: end, status: row.status === "EXEMPT" ? "EXEMPT" : "PAID" },
  });
}

export async function listingAllowsPublic(retreatId: string) {
  const retreat = await prisma.retreat.findUnique({ where: { id: retreatId } });
  if (!retreat?.editorialApproved || retreat.status !== "PUBLISHED") return false;
  const { paymentsVisibleToUsers } = await import("@/lib/mvp");
  if (!paymentsVisibleToUsers()) return true;
  const publication = await currentListingPublication(retreatId);
  if (!publication) return false;
  if (!listingFeeSatisfied(publication.status)) return false;
  if (publication.periodEnd && publication.periodEnd < new Date()) return false;
  return true;
}
