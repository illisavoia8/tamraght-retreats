-- Additive MVP migration: requests, organizer contacts, calendar availability, animal-welfare.
-- Restore plan: pg_dump before apply; restore that dump if this fails. No tables dropped.

CREATE TYPE "AnimalWelfareStatus" AS ENUM ('NOT_SUBMITTED', 'PENDING_REVIEW', 'APPROVED', 'REJECTED', 'SUSPENDED');
CREATE TYPE "EditionAvailability" AS ENUM ('AVAILABLE', 'UNAVAILABLE');

ALTER TYPE "RetreatStatus" ADD VALUE 'PENDING_REVIEW';
ALTER TYPE "RetreatStatus" ADD VALUE 'REJECTED';

ALTER TYPE "EnquiryStatus" ADD VALUE 'CONTACTED';
ALTER TYPE "EnquiryStatus" ADD VALUE 'IN_REVIEW';
ALTER TYPE "EnquiryStatus" ADD VALUE 'APPROVED';
ALTER TYPE "EnquiryStatus" ADD VALUE 'DECLINED';
ALTER TYPE "EnquiryStatus" ADD VALUE 'CONFIRMED';

ALTER TABLE "organizer_profiles"
  ADD COLUMN IF NOT EXISTS "facebook" TEXT,
  ADD COLUMN IF NOT EXISTS "contactEmail" TEXT,
  ADD COLUMN IF NOT EXISTS "phone" TEXT,
  ADD COLUMN IF NOT EXISTS "whatsapp" TEXT,
  ADD COLUMN IF NOT EXISTS "adminReviewNotes" TEXT,
  ADD COLUMN IF NOT EXISTS "rejectedReason" TEXT,
  ADD COLUMN IF NOT EXISTS "suspendedReason" TEXT,
  ADD COLUMN IF NOT EXISTS "animalWelfareStatus" "AnimalWelfareStatus" NOT NULL DEFAULT 'NOT_SUBMITTED',
  ADD COLUMN IF NOT EXISTS "animalWelfareAcceptedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "animalWelfareAcceptedByName" TEXT,
  ADD COLUMN IF NOT EXISTS "animalWelfareVersion" TEXT,
  ADD COLUMN IF NOT EXISTS "animalWelfareReviewedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "animalWelfareReviewedById" TEXT;

ALTER TABLE "retreats"
  ADD COLUMN IF NOT EXISTS "groupSizeMin" INTEGER,
  ADD COLUMN IF NOT EXISTS "groupSizeMax" INTEGER,
  ADD COLUMN IF NOT EXISTS "animalWelfareStatus" "AnimalWelfareStatus" NOT NULL DEFAULT 'NOT_SUBMITTED',
  ADD COLUMN IF NOT EXISTS "animalWelfareConfirmedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "animalWelfareConfirmedByName" TEXT,
  ADD COLUMN IF NOT EXISTS "animalWelfareReviewedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "animalWelfareReviewedById" TEXT;

ALTER TABLE "retreat_editions"
  ADD COLUMN IF NOT EXISTS "availability" "EditionAvailability" NOT NULL DEFAULT 'AVAILABLE';

ALTER TABLE "enquiries"
  ADD COLUMN IF NOT EXISTS "country" TEXT,
  ADD COLUMN IF NOT EXISTS "whatsapp" TEXT,
  ADD COLUMN IF NOT EXISTS "adminNotes" TEXT,
  ADD COLUMN IF NOT EXISTS "termsAcceptedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "animalWelfareAcceptedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "duplicateKey" TEXT;

CREATE TABLE IF NOT EXISTS "organizer_images" (
  "id" TEXT NOT NULL,
  "organizerId" TEXT NOT NULL,
  "storageKey" TEXT NOT NULL,
  "role" "ImageRole" NOT NULL DEFAULT 'GALLERY',
  "alt" TEXT,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "organizer_images_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "animal_welfare_declarations" (
  "id" TEXT NOT NULL,
  "organizerId" TEXT,
  "retreatId" TEXT,
  "acceptedAt" TIMESTAMP(3) NOT NULL,
  "acceptedByUserId" TEXT NOT NULL,
  "acceptedByName" TEXT NOT NULL,
  "version" TEXT NOT NULL,
  "statements" JSONB NOT NULL,
  "adminReviewedAt" TIMESTAMP(3),
  "adminReviewedById" TEXT,
  "complianceStatus" "AnimalWelfareStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
  "rejectionReason" TEXT,
  "suspensionReason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "animal_welfare_declarations_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "organizer_images_organizerId_role_idx" ON "organizer_images"("organizerId", "role");
CREATE INDEX IF NOT EXISTS "animal_welfare_declarations_organizerId_complianceStatus_idx" ON "animal_welfare_declarations"("organizerId", "complianceStatus");
CREATE INDEX IF NOT EXISTS "animal_welfare_declarations_retreatId_complianceStatus_idx" ON "animal_welfare_declarations"("retreatId", "complianceStatus");
CREATE INDEX IF NOT EXISTS "enquiries_userId_status_idx" ON "enquiries"("userId", "status");
CREATE INDEX IF NOT EXISTS "enquiries_email_createdAt_idx" ON "enquiries"("email", "createdAt");

ALTER TABLE "organizer_images"
  ADD CONSTRAINT "organizer_images_organizerId_fkey"
  FOREIGN KEY ("organizerId") REFERENCES "organizer_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "animal_welfare_declarations"
  ADD CONSTRAINT "animal_welfare_declarations_organizerId_fkey"
  FOREIGN KEY ("organizerId") REFERENCES "organizer_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "animal_welfare_declarations"
  ADD CONSTRAINT "animal_welfare_declarations_retreatId_fkey"
  FOREIGN KEY ("retreatId") REFERENCES "retreats"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "animal_welfare_declarations"
  ADD CONSTRAINT "animal_welfare_declarations_adminReviewedById_fkey"
  FOREIGN KEY ("adminReviewedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
