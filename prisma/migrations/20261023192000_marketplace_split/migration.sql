-- AlterEnum
ALTER TYPE "CommissionStatus" ADD VALUE 'WITHHELD';
ALTER TYPE "CommissionStatus" ADD VALUE 'REVERSED';

-- AlterTable organizer payout / connected-account onboarding
ALTER TABLE "organizer_payout_profiles" ALTER COLUMN "method" SET DEFAULT 'CONNECTED_ACCOUNT';
ALTER TABLE "organizer_payout_profiles" ADD COLUMN "connectedAccountId" TEXT;
ALTER TABLE "organizer_payout_profiles" ADD COLUMN "chargesEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "organizer_payout_profiles" ADD COLUMN "payoutsEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "organizer_payout_profiles" ADD COLUMN "detailsSubmitted" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "organizer_payout_profiles" ADD COLUMN "onboardingStatus" TEXT NOT NULL DEFAULT 'NOT_STARTED';
ALTER TABLE "organizer_payout_profiles" ADD COLUMN "financialOnboardingCompletedAt" TIMESTAMP(3);
ALTER TABLE "organizer_payout_profiles" ADD COLUMN "payoutScheduleNote" TEXT;

-- AlterTable bookings (new bookings only; do not rewrite snapshots)
ALTER TABLE "bookings" ALTER COLUMN "collectedBy" SET DEFAULT 'PLATFORM';
ALTER TABLE "bookings" ADD COLUMN "commissionWithheldAmount" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "bookings" ADD COLUMN "organizerAllocatedAmount" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "bookings" ADD COLUMN "providerFeeNonRefundableAmount" INTEGER NOT NULL DEFAULT 0;

-- AlterTable commissions
ALTER TABLE "commissions" ADD COLUMN "withheldAmount" INTEGER NOT NULL DEFAULT 0;

-- AlterTable commission_payments
ALTER TABLE "commission_payments" ALTER COLUMN "method" SET DEFAULT 'AUTOMATIC_SPLIT';

-- AlterTable payments
ALTER TABLE "payments" ALTER COLUMN "collectedBy" SET DEFAULT 'PLATFORM';
ALTER TABLE "payments" ADD COLUMN "commissionAmount" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "payments" ADD COLUMN "organizerShareAmount" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "payments" ADD COLUMN "platformShareAmount" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "payments" ADD COLUMN "applicationFeeAmount" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "payments" ADD COLUMN "splitStatus" TEXT NOT NULL DEFAULT 'NOT_LIVE';
ALTER TABLE "payments" ADD COLUMN "destinationAccountId" TEXT;
ALTER TABLE "payments" ADD COLUMN "fundsAllocatedAt" TIMESTAMP(3);
ALTER TABLE "payments" ADD COLUMN "payoutNote" TEXT;

-- AlterTable transfers
ALTER TABLE "transfers" ALTER COLUMN "provider" SET DEFAULT 'MARKETPLACE';

-- Promote the previous global default (15) to 20. Per-organizer / per-retreat
-- overrides live on their own tables and are left unchanged.
UPDATE "platform_settings"
SET "value" = '20'
WHERE "key" = 'platform_commission_percentage'
  AND "value" IN ('15', '15.0', '15.00');

UPDATE "platform_settings"
SET "value" = 'marketplace_split'
WHERE "key" = 'payment_model'
  AND "value" IN ('commission_only', '');

UPDATE "platform_settings"
SET "value" = 'automatic_withhold'
WHERE "key" = 'commission_collection_method'
  AND "value" IN ('revolut', '');

UPDATE "platform_settings"
SET "value" = 'on_each_payment'
WHERE "key" = 'commission_due'
  AND "value" IN ('after_start_date', '');

UPDATE "platform_settings"
SET "value" = 'platform'
WHERE "key" = 'guest_payment_collected_by'
  AND "value" IN ('organizer', '');
