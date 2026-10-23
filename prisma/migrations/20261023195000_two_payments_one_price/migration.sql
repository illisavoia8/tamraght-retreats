-- AlterEnum
ALTER TYPE "EnquiryStatus" ADD VALUE IF NOT EXISTS 'AVAILABILITY_CONFIRMED';
ALTER TYPE "EnquiryStatus" ADD VALUE IF NOT EXISTS 'SUMMARY_SENT';
ALTER TYPE "EnquiryStatus" ADD VALUE IF NOT EXISTS 'GUEST_ACCEPTED';
ALTER TYPE "EnquiryStatus" ADD VALUE IF NOT EXISTS 'CONVERTED';
ALTER TYPE "PaymentKind" ADD VALUE IF NOT EXISTS 'PLATFORM_SHARE';
ALTER TYPE "PaymentKind" ADD VALUE IF NOT EXISTS 'ORGANIZER_SHARE';

-- Organizer commercial agreement
ALTER TABLE "organizer_profiles" ADD COLUMN IF NOT EXISTS "commercialAgreementVersion" TEXT;
ALTER TABLE "organizer_profiles" ADD COLUMN IF NOT EXISTS "commercialAgreementAcceptedAt" TIMESTAMP(3);
ALTER TABLE "organizer_profiles" ADD COLUMN IF NOT EXISTS "commercialAgreementAcceptedByUserId" TEXT;
ALTER TABLE "organizer_profiles" ADD COLUMN IF NOT EXISTS "commercialAgreementAcceptedByName" TEXT;

-- Retreat two-share enablement
ALTER TABLE "retreats" ADD COLUMN IF NOT EXISTS "twoSharePathEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "retreats" ADD COLUMN IF NOT EXISTS "commercialAgreementVersion" TEXT;

-- Enquiry extras
ALTER TABLE "enquiries" ADD COLUMN IF NOT EXISTS "selectedRoom" TEXT;
ALTER TABLE "enquiries" ADD COLUMN IF NOT EXISTS "datesLabel" TEXT;
ALTER TABLE "enquiries" ADD COLUMN IF NOT EXISTS "retreatUrl" TEXT;
ALTER TABLE "enquiries" ADD COLUMN IF NOT EXISTS "bookingId" TEXT;

-- Booking two-share + timing (do not rewrite financialSnapshot JSON)
ALTER TABLE "bookings" ALTER COLUMN "collectedBy" SET DEFAULT 'TWO_SHARE';
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "platformShareAmount" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "organizerBalanceAmount" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "platformShareStatus" TEXT NOT NULL DEFAULT 'NOT_REQUESTED';
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "organizerShareStatus" TEXT NOT NULL DEFAULT 'NOT_REQUESTED';
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "platformPaymentReference" TEXT;
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "organizerPaymentReference" TEXT;
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "platformShareDueAt" TIMESTAMP(3);
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "organizerShareDueAt" TIMESTAMP(3);
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "bothPaymentsDueImmediately" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "balanceDueDaysBeforeSnapshot" INTEGER;
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "heldPendingPlatformShare" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "platformVerifiedAt" TIMESTAMP(3);
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "organizerShareVerifiedAt" TIMESTAMP(3);
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "platformVerifiedByUserId" TEXT;
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "organizerShareVerifiedByUserId" TEXT;
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "guestAcceptedSummaryAt" TIMESTAMP(3);
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "summarySentAt" TIMESTAMP(3);
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "platformInstructionsSentAt" TIMESTAMP(3);
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "organizerInstructionsSentAt" TIMESTAMP(3);
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "enquiryLifecycle" TEXT NOT NULL DEFAULT 'ENQUIRY';
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "cancellationShareNotes" TEXT;
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "platformShareFiscalLabel" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "bookings_platformPaymentReference_key" ON "bookings"("platformPaymentReference");

-- Backfill amounts for existing rows without rewriting snapshots
UPDATE "bookings"
SET
  "platformShareAmount" = "commissionAmount",
  "organizerBalanceAmount" = GREATEST(0, "customerTotal" - "commissionAmount")
WHERE "platformShareAmount" = 0 AND "commissionAmount" > 0;

-- New-record defaults only; do not rewrite old snapshots
UPDATE "platform_settings"
SET "value" = 'two_payments_one_price'
WHERE "key" = 'payment_model';

UPDATE "platform_settings"
SET "value" = 'guest_pays_platform_share'
WHERE "key" = 'commission_collection_method';

UPDATE "platform_settings"
SET "value" = 'split_direct'
WHERE "key" = 'guest_payment_collected_by';

INSERT INTO "platform_settings" ("key", "value", "updatedAt")
SELECT 'balance_due_days_before', '30', CURRENT_TIMESTAMP
WHERE NOT EXISTS (
  SELECT 1 FROM "platform_settings" WHERE "key" = 'balance_due_days_before'
);
