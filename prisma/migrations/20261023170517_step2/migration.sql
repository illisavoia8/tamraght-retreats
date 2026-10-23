-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('ACTIVE', 'SUSPENDED', 'DELETED');

-- CreateEnum
CREATE TYPE "OrganizerStatus" AS ENUM ('DRAFT', 'PENDING_REVIEW', 'APPROVED', 'REJECTED', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "ApplicationStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'NEEDS_INFO', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "DocumentVisibility" AS ENUM ('PRIVATE', 'PUBLIC');

-- CreateEnum
CREATE TYPE "RetreatStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'IN_REVIEW', 'CHANGES_REQUESTED', 'PUBLISHED', 'SUSPENDED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "EditionStatus" AS ENUM ('SCHEDULED', 'SOLD_OUT', 'CANCELLED', 'COMPLETED');

-- CreateEnum
CREATE TYPE "ImageRole" AS ENUM ('COVER', 'GALLERY', 'PROFILE', 'LOGO', 'TEACHER', 'HERO');

-- CreateEnum
CREATE TYPE "ExperienceLevel" AS ENUM ('ALL_LEVELS', 'BEGINNER', 'INTERMEDIATE', 'ADVANCED');

-- CreateEnum
CREATE TYPE "MealPlan" AS ENUM ('NONE', 'BREAKFAST', 'HALF_BOARD', 'FULL_BOARD');

-- CreateEnum
CREATE TYPE "RoomStyle" AS ENUM ('SHARED', 'PRIVATE', 'MIXED');

-- CreateEnum
CREATE TYPE "CancellationType" AS ENUM ('FLEXIBLE', 'MODERATE', 'STRICT', 'CUSTOM');

-- CreateEnum
CREATE TYPE "PriceBasis" AS ENUM ('PER_PERSON', 'PER_ROOM');

-- CreateEnum
CREATE TYPE "BookingMode" AS ENUM ('INSTANT', 'REQUEST');

-- CreateEnum
CREATE TYPE "PaymentScheduleKind" AS ENUM ('FULL', 'DEPOSIT_BALANCE');

-- CreateEnum
CREATE TYPE "EnquiryStatus" AS ENUM ('NEW', 'IN_PROGRESS', 'CLOSED');

-- CreateEnum
CREATE TYPE "BookingStatus" AS ENUM ('DRAFT', 'HOLD', 'REQUESTED', 'ACCEPTED', 'DECLINED', 'PENDING', 'AWAITING_PAYMENT', 'CONFIRMED', 'CANCELLED', 'EXPIRED', 'REFUNDED', 'COMPLETED', 'DISPUTED');

-- CreateEnum
CREATE TYPE "BookingPaymentStatus" AS ENUM ('UNPAID', 'DEPOSIT_DUE', 'DEPOSIT_PAID', 'BALANCE_DUE', 'PAID', 'PARTIALLY_REFUNDED', 'REFUNDED', 'FAILED');

-- CreateEnum
CREATE TYPE "TransferStatus" AS ENUM ('NOT_APPLICABLE', 'PENDING', 'SENT', 'FAILED', 'REVERSED');

-- CreateEnum
CREATE TYPE "CommissionStatus" AS ENUM ('PROJECTED', 'DUE', 'INVOICED', 'PAID', 'OVERDUE', 'WAIVED', 'DISPUTED');

-- CreateEnum
CREATE TYPE "InventoryHoldStatus" AS ENUM ('ACTIVE', 'CONSUMED', 'EXPIRED', 'RELEASED');

-- CreateEnum
CREATE TYPE "ListingFeeStatus" AS ENUM ('NOT_REQUIRED', 'DUE', 'PAID', 'EXEMPT', 'EXPIRED', 'WAIVED', 'CREDITED');

-- CreateEnum
CREATE TYPE "ReviewModerationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "PaymentKind" AS ENUM ('BOOKING_FULL', 'BOOKING_DEPOSIT', 'BOOKING_BALANCE', 'LISTING_FEE', 'COMMISSION', 'GUEST_FEE');

-- CreateEnum
CREATE TYPE "PaymentRecordStatus" AS ENUM ('PENDING_CONFIRMATION', 'CONFIRMED', 'FAILED', 'CANCELLED', 'REFUNDED');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "emailVerified" BOOLEAN NOT NULL DEFAULT false,
    "image" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "status" "UserStatus" NOT NULL DEFAULT 'ACTIVE',
    "locale" TEXT NOT NULL DEFAULT 'en',
    "isAdmin" BOOLEAN NOT NULL DEFAULT false,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "token" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "userId" TEXT NOT NULL,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "accounts" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "accessToken" TEXT,
    "refreshToken" TEXT,
    "idToken" TEXT,
    "accessTokenExpiresAt" TIMESTAMP(3),
    "refreshTokenExpiresAt" TIMESTAMP(3),
    "scope" TEXT,
    "password" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verifications" (
    "id" TEXT NOT NULL,
    "identifier" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "verifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "guest_profiles" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "firstName" TEXT,
    "lastName" TEXT,
    "phone" TEXT,
    "nationality" TEXT,
    "dateOfBirth" TIMESTAMP(3),
    "newsletterConsent" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "guest_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organizer_profiles" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "brandName" TEXT,
    "bio" TEXT,
    "experience" TEXT,
    "languages" TEXT[],
    "specialties" TEXT[],
    "website" TEXT,
    "instagram" TEXT,
    "locationLabel" TEXT,
    "profileImageId" TEXT,
    "logoImageId" TEXT,
    "status" "OrganizerStatus" NOT NULL DEFAULT 'DRAFT',
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "organizer_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organizer_legal_profiles" (
    "id" TEXT NOT NULL,
    "organizerId" TEXT NOT NULL,
    "legalName" TEXT,
    "ice" TEXT,
    "rc" TEXT,
    "taxId" TEXT,
    "addressLine1" TEXT,
    "city" TEXT,
    "country" TEXT NOT NULL DEFAULT 'MA',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "organizer_legal_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organizer_payout_profiles" (
    "id" TEXT NOT NULL,
    "organizerId" TEXT NOT NULL,
    "method" TEXT NOT NULL DEFAULT 'REVOLUT',
    "revolutIdentifier" TEXT,
    "accountHolder" TEXT,
    "iban" TEXT,
    "bic" TEXT,
    "instructions" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "organizer_payout_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organizer_onboarding" (
    "id" TEXT NOT NULL,
    "organizerId" TEXT NOT NULL,
    "currentStep" INTEGER NOT NULL DEFAULT 1,
    "completedSteps" INTEGER[],
    "submittedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "organizer_onboarding_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organizer_commission_overrides" (
    "id" TEXT NOT NULL,
    "organizerId" TEXT NOT NULL,
    "ratePercent" DECIMAL(5,2),
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "organizer_commission_overrides_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organizer_listing_fee_overrides" (
    "id" TEXT NOT NULL,
    "organizerId" TEXT NOT NULL,
    "amountCents" INTEGER,
    "currency" TEXT,
    "publicationDays" INTEGER,
    "exempt" BOOLEAN NOT NULL DEFAULT false,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "organizer_listing_fee_overrides_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organizer_applications" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "organizerId" TEXT,
    "status" "ApplicationStatus" NOT NULL DEFAULT 'DRAFT',
    "contactName" TEXT NOT NULL,
    "organizationName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "location" TEXT,
    "legalName" TEXT,
    "ice" TEXT,
    "rc" TEXT,
    "taxId" TEXT,
    "website" TEXT,
    "instagram" TEXT,
    "facebook" TEXT,
    "presentation" TEXT,
    "relevantExperience" TEXT,
    "acceptedTermsAt" TIMESTAMP(3),
    "adminNote" TEXT,
    "applicantReply" TEXT,
    "submittedAt" TIMESTAMP(3),
    "reviewedAt" TIMESTAMP(3),
    "reviewedById" TEXT,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "organizer_applications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organizer_documents" (
    "id" TEXT NOT NULL,
    "applicationId" TEXT,
    "organizerId" TEXT,
    "storageKey" TEXT NOT NULL,
    "originalName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "visibility" "DocumentVisibility" NOT NULL DEFAULT 'PRIVATE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "organizer_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "retreat_categories" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "retreat_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory_groups" (
    "id" TEXT NOT NULL,
    "organizerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "remainingSpots" INTEGER NOT NULL,
    "totalSpots" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "inventory_groups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "retreats" (
    "id" TEXT NOT NULL,
    "organizerId" TEXT NOT NULL,
    "categoryId" TEXT,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "shortDescription" TEXT,
    "fullDescription" TEXT,
    "audience" TEXT,
    "locationLabel" TEXT NOT NULL DEFAULT 'Tamraght, Morocco',
    "venueName" TEXT,
    "geoLat" DECIMAL(9,6),
    "geoLng" DECIMAL(9,6),
    "languages" TEXT[],
    "level" "ExperienceLevel" NOT NULL DEFAULT 'ALL_LEVELS',
    "mealPlan" "MealPlan" NOT NULL DEFAULT 'FULL_BOARD',
    "roomStyle" "RoomStyle" NOT NULL DEFAULT 'MIXED',
    "transferIncluded" BOOLEAN NOT NULL DEFAULT false,
    "transferNotes" TEXT,
    "arrivalNotes" TEXT,
    "cancellationType" "CancellationType" NOT NULL DEFAULT 'FLEXIBLE',
    "conditions" TEXT,
    "priceBasis" "PriceBasis" NOT NULL DEFAULT 'PER_PERSON',
    "occupancyNotes" TEXT,
    "status" "RetreatStatus" NOT NULL DEFAULT 'DRAFT',
    "wizardStep" INTEGER NOT NULL DEFAULT 1,
    "cancellationPolicyId" TEXT,
    "isFeatured" BOOLEAN NOT NULL DEFAULT false,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "isListed" BOOLEAN NOT NULL DEFAULT false,
    "editorialApproved" BOOLEAN NOT NULL DEFAULT false,
    "animalTourism" BOOLEAN NOT NULL DEFAULT false,
    "publishedAt" TIMESTAMP(3),
    "submittedAt" TIMESTAMP(3),
    "reviewNotes" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "reviewedById" TEXT,
    "liveSnapshot" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "bookingMode" "BookingMode" NOT NULL DEFAULT 'REQUEST',
    "paymentSchedule" "PaymentScheduleKind" NOT NULL DEFAULT 'FULL',
    "depositPercent" DECIMAL(5,2),
    "balanceDueDaysBefore" INTEGER,
    "requestPayByHours" INTEGER NOT NULL DEFAULT 48,
    "instantPayByHours" INTEGER NOT NULL DEFAULT 24,
    "commissionRatePercent" DECIMAL(5,2),
    "extrasCommissionable" BOOLEAN NOT NULL DEFAULT true,
    "discountsCommissionable" BOOLEAN NOT NULL DEFAULT true,
    "taxesCommissionable" BOOLEAN NOT NULL DEFAULT false,
    "guestFeeEnabled" BOOLEAN,
    "listingFeeExempt" BOOLEAN NOT NULL DEFAULT false,
    "listingFeeExemptReason" TEXT,
    "publicationDays" INTEGER,
    "autoRenew" BOOLEAN NOT NULL DEFAULT false,
    "commissionAcceptedAt" TIMESTAMP(3),
    "commissionAcceptedByName" TEXT,
    "pubCategoryId" TEXT,
    "pubMinPriceCents" INTEGER,
    "pubDurationDays" INTEGER,
    "pubLevel" "ExperienceLevel",
    "pubLanguages" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "pubMealPlan" "MealPlan",
    "pubRoomStyle" "RoomStyle",
    "pubTransferIncluded" BOOLEAN,
    "pubCancellationType" "CancellationType",

    CONSTRAINT "retreats_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "retreat_revisions" (
    "id" TEXT NOT NULL,
    "retreatId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "snapshot" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "notes" TEXT,
    "organizerNote" TEXT,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMP(3),
    "reviewedById" TEXT,

    CONSTRAINT "retreat_revisions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "retreat_editions" (
    "id" TEXT NOT NULL,
    "retreatId" TEXT NOT NULL,
    "inventoryGroupId" TEXT,
    "name" TEXT,
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "days" INTEGER NOT NULL,
    "nights" INTEGER NOT NULL,
    "checkInNotes" TEXT,
    "checkOutNotes" TEXT,
    "totalSpots" INTEGER NOT NULL,
    "remainingSpots" INTEGER NOT NULL DEFAULT 0,
    "heldSpots" INTEGER NOT NULL DEFAULT 0,
    "minParticipants" INTEGER NOT NULL DEFAULT 1,
    "status" "EditionStatus" NOT NULL DEFAULT 'SCHEDULED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "retreat_editions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pricing_options" (
    "id" TEXT NOT NULL,
    "editionId" TEXT NOT NULL,
    "roomId" TEXT,
    "name" TEXT NOT NULL,
    "accommodationType" TEXT,
    "occupancy" INTEGER NOT NULL DEFAULT 1,
    "priceAmount" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'EUR',
    "priceBasis" "PriceBasis" NOT NULL DEFAULT 'PER_PERSON',
    "spots" INTEGER,
    "remainingSpots" INTEGER,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "pricing_options_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "retreat_inclusions" (
    "id" TEXT NOT NULL,
    "retreatId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "kind" TEXT,

    CONSTRAINT "retreat_inclusions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "retreat_exclusions" (
    "id" TEXT NOT NULL,
    "retreatId" TEXT NOT NULL,
    "label" TEXT NOT NULL,

    CONSTRAINT "retreat_exclusions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "retreat_program_days" (
    "id" TEXT NOT NULL,
    "retreatId" TEXT NOT NULL,
    "dayNumber" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "mealsIncluded" TEXT[] DEFAULT ARRAY[]::TEXT[],

    CONSTRAINT "retreat_program_days_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "retreat_program_activities" (
    "id" TEXT NOT NULL,
    "dayId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "startTime" TEXT,
    "endTime" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "retreat_program_activities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "retreat_rooms" (
    "id" TEXT NOT NULL,
    "retreatId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "occupancy" INTEGER NOT NULL DEFAULT 2,
    "bedType" TEXT,
    "description" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "retreat_rooms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "retreat_meals" (
    "id" TEXT NOT NULL,
    "retreatId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "dietaryNotes" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "retreat_meals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "retreat_teachers" (
    "id" TEXT NOT NULL,
    "retreatId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" TEXT,
    "bio" TEXT,
    "photoKey" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "retreat_teachers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "retreat_extras" (
    "id" TEXT NOT NULL,
    "retreatId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "priceAmount" INTEGER NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'EUR',
    "perPerson" BOOLEAN NOT NULL DEFAULT true,
    "commissionable" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "retreat_extras_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "retreat_documents" (
    "id" TEXT NOT NULL,
    "retreatId" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "originalName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'programme',
    "visibility" "DocumentVisibility" NOT NULL DEFAULT 'PRIVATE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "retreat_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "retreat_images" (
    "id" TEXT NOT NULL,
    "retreatId" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "role" "ImageRole" NOT NULL DEFAULT 'GALLERY',
    "alt" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "width" INTEGER,
    "height" INTEGER,

    CONSTRAINT "retreat_images_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "retreat_faqs" (
    "id" TEXT NOT NULL,
    "retreatId" TEXT NOT NULL,
    "question" TEXT NOT NULL,
    "answer" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "retreat_faqs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "retreat_highlights" (
    "id" TEXT NOT NULL,
    "retreatId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "retreat_highlights_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "amenities" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "amenities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "retreat_amenities" (
    "retreatId" TEXT NOT NULL,
    "amenityId" TEXT NOT NULL,

    CONSTRAINT "retreat_amenities_pkey" PRIMARY KEY ("retreatId","amenityId")
);

-- CreateTable
CREATE TABLE "cancellation_policies" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "cancellation_policies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "media_assets" (
    "id" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "role" "ImageRole" NOT NULL DEFAULT 'GALLERY',
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "width" INTEGER,
    "height" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "media_assets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "enquiries" (
    "id" TEXT NOT NULL,
    "publicRef" TEXT NOT NULL,
    "retreatId" TEXT NOT NULL,
    "editionId" TEXT,
    "pricingOptionId" TEXT,
    "organizerId" TEXT NOT NULL,
    "userId" TEXT,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "guests" INTEGER NOT NULL DEFAULT 1,
    "message" TEXT NOT NULL,
    "status" "EnquiryStatus" NOT NULL DEFAULT 'NEW',
    "organizerReply" TEXT,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "enquiries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contact_messages" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "topic" TEXT,
    "message" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "contact_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "journal_posts" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "excerpt" TEXT,
    "body" TEXT NOT NULL,
    "coverKey" TEXT,
    "authorId" TEXT,
    "authorName" TEXT,
    "publishedAt" TIMESTAMP(3),
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "journal_posts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "booking_sequences" (
    "year" INTEGER NOT NULL,
    "last" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "booking_sequences_pkey" PRIMARY KEY ("year")
);

-- CreateTable
CREATE TABLE "inventory_holds" (
    "id" TEXT NOT NULL,
    "editionId" TEXT NOT NULL,
    "pricingOptionId" TEXT,
    "bookingId" TEXT,
    "spots" INTEGER NOT NULL,
    "status" "InventoryHoldStatus" NOT NULL DEFAULT 'ACTIVE',
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "releasedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "inventory_holds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bookings" (
    "id" TEXT NOT NULL,
    "publicRef" TEXT NOT NULL,
    "guestId" TEXT NOT NULL,
    "organizerId" TEXT NOT NULL,
    "retreatId" TEXT NOT NULL,
    "editionId" TEXT NOT NULL,
    "pricingOptionId" TEXT,
    "roomId" TEXT,
    "guestCount" INTEGER NOT NULL DEFAULT 1,
    "status" "BookingStatus" NOT NULL DEFAULT 'REQUESTED',
    "paymentStatus" "BookingPaymentStatus" NOT NULL DEFAULT 'UNPAID',
    "transferStatus" "TransferStatus" NOT NULL DEFAULT 'NOT_APPLICABLE',
    "mode" "BookingMode" NOT NULL DEFAULT 'REQUEST',
    "paymentSchedule" "PaymentScheduleKind" NOT NULL DEFAULT 'FULL',
    "currency" TEXT NOT NULL DEFAULT 'EUR',
    "packageAmount" INTEGER NOT NULL DEFAULT 0,
    "extrasAmount" INTEGER NOT NULL DEFAULT 0,
    "discountAmount" INTEGER NOT NULL DEFAULT 0,
    "taxAmount" INTEGER NOT NULL DEFAULT 0,
    "guestFeeAmount" INTEGER NOT NULL DEFAULT 0,
    "guestFeeRatePercent" DECIMAL(5,2),
    "customerTotal" INTEGER NOT NULL,
    "commissionableBase" INTEGER NOT NULL DEFAULT 0,
    "commissionRatePercent" DECIMAL(5,2) NOT NULL,
    "commissionAmount" INTEGER NOT NULL,
    "commissionSource" TEXT NOT NULL DEFAULT 'global',
    "rateDefined" BOOLEAN NOT NULL DEFAULT false,
    "providerCostAmount" INTEGER NOT NULL DEFAULT 0,
    "refundedAmount" INTEGER NOT NULL DEFAULT 0,
    "organizerGrossAmount" INTEGER NOT NULL DEFAULT 0,
    "organizerNetAmount" INTEGER NOT NULL,
    "remainderAmount" INTEGER NOT NULL DEFAULT 0,
    "depositAmount" INTEGER NOT NULL DEFAULT 0,
    "balanceAmount" INTEGER NOT NULL DEFAULT 0,
    "amountDueNow" INTEGER NOT NULL DEFAULT 0,
    "paidAmount" INTEGER NOT NULL DEFAULT 0,
    "collectedBy" TEXT NOT NULL DEFAULT 'ORGANIZER',
    "cancellationPolicySnapshot" TEXT,
    "retreatSnapshot" JSONB,
    "pricingSnapshot" JSONB,
    "inclusionsSnapshot" JSONB,
    "conditionsSnapshot" JSONB,
    "financialSnapshot" JSONB,
    "guestPaymentNotes" TEXT,
    "requestMessage" TEXT,
    "termsAcceptedAt" TIMESTAMP(3),
    "payByAt" TIMESTAMP(3),
    "depositDueAt" TIMESTAMP(3),
    "balanceDueAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "acceptedAt" TIMESTAMP(3),
    "declinedAt" TIMESTAMP(3),
    "confirmedAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "bookings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "booking_guests" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "dietary" TEXT,
    "nationality" TEXT,
    "dateOfBirth" TIMESTAMP(3),
    "emergencyContact" TEXT,
    "isLeadGuest" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "booking_guests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "booking_extras" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "extraId" TEXT,
    "name" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "perPerson" BOOLEAN NOT NULL DEFAULT true,
    "currency" TEXT NOT NULL DEFAULT 'EUR',

    CONSTRAINT "booking_extras_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "booking_documents" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "originalName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'confirmation',
    "visibility" "DocumentVisibility" NOT NULL DEFAULT 'PRIVATE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "booking_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "commissions" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "organizerId" TEXT NOT NULL,
    "ratePercent" DECIMAL(5,2) NOT NULL,
    "amount" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'EUR',
    "status" "CommissionStatus" NOT NULL DEFAULT 'PROJECTED',
    "source" TEXT NOT NULL DEFAULT 'global',
    "dueAt" TIMESTAMP(3),
    "invoicedAt" TIMESTAMP(3),
    "paidAt" TIMESTAMP(3),
    "revolutReference" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "commissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "commission_payments" (
    "id" TEXT NOT NULL,
    "commissionId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'EUR',
    "method" TEXT NOT NULL DEFAULT 'REVOLUT',
    "reference" TEXT,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "recordedByUserId" TEXT,
    "notes" TEXT,

    CONSTRAINT "commission_payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "listing_publications" (
    "id" TEXT NOT NULL,
    "retreatId" TEXT NOT NULL,
    "organizerId" TEXT NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'EUR',
    "status" "ListingFeeStatus" NOT NULL DEFAULT 'DUE',
    "periodStart" TIMESTAMP(3),
    "periodEnd" TIMESTAMP(3),
    "publicationDays" INTEGER NOT NULL,
    "autoRenew" BOOLEAN NOT NULL DEFAULT false,
    "exemptionReason" TEXT,
    "rejectedFeeTreatment" TEXT,
    "conditionsSnapshot" JSONB,
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "listing_publications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payments" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT,
    "listingPublicationId" TEXT,
    "kind" "PaymentKind" NOT NULL DEFAULT 'BOOKING_FULL',
    "provider" TEXT NOT NULL,
    "providerRef" TEXT,
    "idempotencyKey" TEXT,
    "status" "PaymentRecordStatus" NOT NULL DEFAULT 'PENDING_CONFIRMATION',
    "grossAmount" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'EUR',
    "processingFee" INTEGER NOT NULL DEFAULT 0,
    "method" TEXT NOT NULL DEFAULT 'EXTERNAL',
    "reference" TEXT,
    "proofStorageKey" TEXT,
    "collectedBy" TEXT NOT NULL DEFAULT 'ORGANIZER',
    "recordedByUserId" TEXT,
    "failureReason" TEXT,
    "notes" TEXT,
    "confirmedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refunds" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "paymentId" TEXT,
    "amount" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'EUR',
    "reason" TEXT,
    "status" TEXT NOT NULL,
    "method" TEXT NOT NULL DEFAULT 'EXTERNAL',
    "reference" TEXT,
    "recordedByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refunds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transfers" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT,
    "listingPublicationId" TEXT,
    "organizerId" TEXT NOT NULL,
    "direction" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'EUR',
    "status" "TransferStatus" NOT NULL DEFAULT 'PENDING',
    "provider" TEXT NOT NULL DEFAULT 'REVOLUT',
    "providerRef" TEXT,
    "notes" TEXT,
    "recordedByUserId" TEXT,
    "sentAt" TIMESTAMP(3),
    "reversedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "transfers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "disputes" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "reason" TEXT NOT NULL,
    "resolution" TEXT,
    "openedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "disputes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_reminders" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "idempotencyKey" TEXT NOT NULL,

    CONSTRAINT "payment_reminders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "statements" (
    "id" TEXT NOT NULL,
    "organizerId" TEXT NOT NULL,
    "periodStart" TIMESTAMP(3) NOT NULL,
    "periodEnd" TIMESTAMP(3) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'EUR',
    "payload" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "statements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "webhook_events" (
    "id" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "providerEventId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "processedAt" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'RECEIVED',
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "webhook_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "email_dispatches" (
    "id" TEXT NOT NULL,
    "template" TEXT NOT NULL,
    "to" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "entity" TEXT,
    "entityId" TEXT,
    "idempotencyKey" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT,
    "providerMessageId" TEXT,
    "actorId" TEXT,
    "sentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "email_dispatches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reviews" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "retreatId" TEXT NOT NULL,
    "guestId" TEXT NOT NULL,
    "overall" INTEGER NOT NULL,
    "organization" INTEGER,
    "accommodation" INTEGER,
    "activities" INTEGER,
    "value" INTEGER,
    "body" TEXT,
    "moderationStatus" "ReviewModerationStatus" NOT NULL DEFAULT 'PENDING',
    "moderationNote" TEXT,
    "moderatedAt" TIMESTAMP(3),
    "moderatedById" TEXT,
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "conversations" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT,
    "guestId" TEXT NOT NULL,
    "organizerId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "conversations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "messages" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "senderId" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "readAt" TIMESTAMP(3),

    CONSTRAINT "messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "favorites" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "retreatId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "favorites_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT,
    "href" TEXT,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL,
    "actorId" TEXT,
    "action" TEXT NOT NULL,
    "entity" TEXT NOT NULL,
    "entityId" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "platform_settings" (
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "platform_settings_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "homepage_blocks" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "title" TEXT,
    "body" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "homepage_blocks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cms_pages" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "seoTitle" TEXT,
    "seoDescription" TEXT,
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cms_pages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "newsletter_subscribers" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "userId" TEXT,
    "locale" TEXT NOT NULL DEFAULT 'en',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "newsletter_subscribers_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_token_key" ON "sessions"("token");

-- CreateIndex
CREATE INDEX "sessions_userId_idx" ON "sessions"("userId");

-- CreateIndex
CREATE INDEX "accounts_userId_idx" ON "accounts"("userId");

-- CreateIndex
CREATE INDEX "verifications_identifier_idx" ON "verifications"("identifier");

-- CreateIndex
CREATE UNIQUE INDEX "guest_profiles_userId_key" ON "guest_profiles"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "organizer_profiles_userId_key" ON "organizer_profiles"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "organizer_profiles_slug_key" ON "organizer_profiles"("slug");

-- CreateIndex
CREATE INDEX "organizer_profiles_status_idx" ON "organizer_profiles"("status");

-- CreateIndex
CREATE UNIQUE INDEX "organizer_legal_profiles_organizerId_key" ON "organizer_legal_profiles"("organizerId");

-- CreateIndex
CREATE UNIQUE INDEX "organizer_payout_profiles_organizerId_key" ON "organizer_payout_profiles"("organizerId");

-- CreateIndex
CREATE UNIQUE INDEX "organizer_onboarding_organizerId_key" ON "organizer_onboarding"("organizerId");

-- CreateIndex
CREATE UNIQUE INDEX "organizer_commission_overrides_organizerId_key" ON "organizer_commission_overrides"("organizerId");

-- CreateIndex
CREATE UNIQUE INDEX "organizer_listing_fee_overrides_organizerId_key" ON "organizer_listing_fee_overrides"("organizerId");

-- CreateIndex
CREATE UNIQUE INDEX "organizer_applications_userId_key" ON "organizer_applications"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "organizer_applications_organizerId_key" ON "organizer_applications"("organizerId");

-- CreateIndex
CREATE INDEX "organizer_applications_status_idx" ON "organizer_applications"("status");

-- CreateIndex
CREATE UNIQUE INDEX "retreat_categories_slug_key" ON "retreat_categories"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "retreats_slug_key" ON "retreats"("slug");

-- CreateIndex
CREATE INDEX "retreats_status_isListed_isFeatured_idx" ON "retreats"("status", "isListed", "isFeatured");

-- CreateIndex
CREATE INDEX "retreats_organizerId_idx" ON "retreats"("organizerId");

-- CreateIndex
CREATE INDEX "retreats_categoryId_idx" ON "retreats"("categoryId");

-- CreateIndex
CREATE INDEX "retreats_isListed_pubCategoryId_idx" ON "retreats"("isListed", "pubCategoryId");

-- CreateIndex
CREATE INDEX "retreat_revisions_retreatId_status_idx" ON "retreat_revisions"("retreatId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "retreat_revisions_retreatId_version_key" ON "retreat_revisions"("retreatId", "version");

-- CreateIndex
CREATE INDEX "retreat_editions_retreatId_startDate_idx" ON "retreat_editions"("retreatId", "startDate");

-- CreateIndex
CREATE INDEX "retreat_editions_startDate_status_idx" ON "retreat_editions"("startDate", "status");

-- CreateIndex
CREATE INDEX "retreat_editions_inventoryGroupId_idx" ON "retreat_editions"("inventoryGroupId");

-- CreateIndex
CREATE UNIQUE INDEX "retreat_program_days_retreatId_dayNumber_key" ON "retreat_program_days"("retreatId", "dayNumber");

-- CreateIndex
CREATE INDEX "retreat_program_activities_dayId_sortOrder_idx" ON "retreat_program_activities"("dayId", "sortOrder");

-- CreateIndex
CREATE INDEX "retreat_images_retreatId_role_idx" ON "retreat_images"("retreatId", "role");

-- CreateIndex
CREATE UNIQUE INDEX "amenities_slug_key" ON "amenities"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "cancellation_policies_slug_key" ON "cancellation_policies"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "media_assets_storageKey_key" ON "media_assets"("storageKey");

-- CreateIndex
CREATE UNIQUE INDEX "enquiries_publicRef_key" ON "enquiries"("publicRef");

-- CreateIndex
CREATE INDEX "enquiries_organizerId_status_idx" ON "enquiries"("organizerId", "status");

-- CreateIndex
CREATE INDEX "enquiries_retreatId_idx" ON "enquiries"("retreatId");

-- CreateIndex
CREATE UNIQUE INDEX "journal_posts_slug_key" ON "journal_posts"("slug");

-- CreateIndex
CREATE INDEX "journal_posts_publishedAt_idx" ON "journal_posts"("publishedAt");

-- CreateIndex
CREATE UNIQUE INDEX "inventory_holds_bookingId_key" ON "inventory_holds"("bookingId");

-- CreateIndex
CREATE INDEX "inventory_holds_editionId_status_expiresAt_idx" ON "inventory_holds"("editionId", "status", "expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "bookings_publicRef_key" ON "bookings"("publicRef");

-- CreateIndex
CREATE INDEX "bookings_guestId_status_idx" ON "bookings"("guestId", "status");

-- CreateIndex
CREATE INDEX "bookings_organizerId_status_idx" ON "bookings"("organizerId", "status");

-- CreateIndex
CREATE INDEX "bookings_editionId_status_idx" ON "bookings"("editionId", "status");

-- CreateIndex
CREATE INDEX "bookings_publicRef_idx" ON "bookings"("publicRef");

-- CreateIndex
CREATE INDEX "bookings_paymentStatus_idx" ON "bookings"("paymentStatus");

-- CreateIndex
CREATE UNIQUE INDEX "bookings_guestId_editionId_publicRef_key" ON "bookings"("guestId", "editionId", "publicRef");

-- CreateIndex
CREATE UNIQUE INDEX "commissions_bookingId_key" ON "commissions"("bookingId");

-- CreateIndex
CREATE INDEX "commissions_organizerId_status_idx" ON "commissions"("organizerId", "status");

-- CreateIndex
CREATE INDEX "commissions_dueAt_status_idx" ON "commissions"("dueAt", "status");

-- CreateIndex
CREATE INDEX "listing_publications_retreatId_status_idx" ON "listing_publications"("retreatId", "status");

-- CreateIndex
CREATE INDEX "listing_publications_organizerId_status_idx" ON "listing_publications"("organizerId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "payments_providerRef_key" ON "payments"("providerRef");

-- CreateIndex
CREATE UNIQUE INDEX "payments_idempotencyKey_key" ON "payments"("idempotencyKey");

-- CreateIndex
CREATE INDEX "payments_bookingId_status_idx" ON "payments"("bookingId", "status");

-- CreateIndex
CREATE INDEX "payments_listingPublicationId_idx" ON "payments"("listingPublicationId");

-- CreateIndex
CREATE INDEX "transfers_organizerId_status_idx" ON "transfers"("organizerId", "status");

-- CreateIndex
CREATE INDEX "disputes_bookingId_idx" ON "disputes"("bookingId");

-- CreateIndex
CREATE UNIQUE INDEX "payment_reminders_idempotencyKey_key" ON "payment_reminders"("idempotencyKey");

-- CreateIndex
CREATE INDEX "payment_reminders_bookingId_kind_idx" ON "payment_reminders"("bookingId", "kind");

-- CreateIndex
CREATE INDEX "statements_organizerId_periodStart_idx" ON "statements"("organizerId", "periodStart");

-- CreateIndex
CREATE UNIQUE INDEX "webhook_events_provider_providerEventId_key" ON "webhook_events"("provider", "providerEventId");

-- CreateIndex
CREATE UNIQUE INDEX "email_dispatches_idempotencyKey_key" ON "email_dispatches"("idempotencyKey");

-- CreateIndex
CREATE INDEX "email_dispatches_entity_entityId_idx" ON "email_dispatches"("entity", "entityId");

-- CreateIndex
CREATE UNIQUE INDEX "reviews_bookingId_key" ON "reviews"("bookingId");

-- CreateIndex
CREATE INDEX "reviews_retreatId_idx" ON "reviews"("retreatId");

-- CreateIndex
CREATE INDEX "reviews_moderationStatus_idx" ON "reviews"("moderationStatus");

-- CreateIndex
CREATE UNIQUE INDEX "conversations_bookingId_key" ON "conversations"("bookingId");

-- CreateIndex
CREATE INDEX "conversations_guestId_idx" ON "conversations"("guestId");

-- CreateIndex
CREATE INDEX "conversations_organizerId_idx" ON "conversations"("organizerId");

-- CreateIndex
CREATE INDEX "messages_conversationId_createdAt_idx" ON "messages"("conversationId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "favorites_userId_retreatId_key" ON "favorites"("userId", "retreatId");

-- CreateIndex
CREATE INDEX "notifications_userId_readAt_idx" ON "notifications"("userId", "readAt");

-- CreateIndex
CREATE INDEX "audit_logs_entity_entityId_idx" ON "audit_logs"("entity", "entityId");

-- CreateIndex
CREATE INDEX "audit_logs_createdAt_idx" ON "audit_logs"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "homepage_blocks_key_key" ON "homepage_blocks"("key");

-- CreateIndex
CREATE UNIQUE INDEX "cms_pages_slug_key" ON "cms_pages"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "newsletter_subscribers_email_key" ON "newsletter_subscribers"("email");

-- CreateIndex
CREATE UNIQUE INDEX "newsletter_subscribers_userId_key" ON "newsletter_subscribers"("userId");

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "guest_profiles" ADD CONSTRAINT "guest_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organizer_profiles" ADD CONSTRAINT "organizer_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organizer_legal_profiles" ADD CONSTRAINT "organizer_legal_profiles_organizerId_fkey" FOREIGN KEY ("organizerId") REFERENCES "organizer_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organizer_payout_profiles" ADD CONSTRAINT "organizer_payout_profiles_organizerId_fkey" FOREIGN KEY ("organizerId") REFERENCES "organizer_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organizer_onboarding" ADD CONSTRAINT "organizer_onboarding_organizerId_fkey" FOREIGN KEY ("organizerId") REFERENCES "organizer_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organizer_commission_overrides" ADD CONSTRAINT "organizer_commission_overrides_organizerId_fkey" FOREIGN KEY ("organizerId") REFERENCES "organizer_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organizer_listing_fee_overrides" ADD CONSTRAINT "organizer_listing_fee_overrides_organizerId_fkey" FOREIGN KEY ("organizerId") REFERENCES "organizer_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organizer_applications" ADD CONSTRAINT "organizer_applications_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organizer_applications" ADD CONSTRAINT "organizer_applications_organizerId_fkey" FOREIGN KEY ("organizerId") REFERENCES "organizer_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organizer_applications" ADD CONSTRAINT "organizer_applications_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organizer_documents" ADD CONSTRAINT "organizer_documents_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "organizer_applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organizer_documents" ADD CONSTRAINT "organizer_documents_organizerId_fkey" FOREIGN KEY ("organizerId") REFERENCES "organizer_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "retreats" ADD CONSTRAINT "retreats_organizerId_fkey" FOREIGN KEY ("organizerId") REFERENCES "organizer_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "retreats" ADD CONSTRAINT "retreats_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "retreat_categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "retreats" ADD CONSTRAINT "retreats_cancellationPolicyId_fkey" FOREIGN KEY ("cancellationPolicyId") REFERENCES "cancellation_policies"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "retreats" ADD CONSTRAINT "retreats_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "retreat_revisions" ADD CONSTRAINT "retreat_revisions_retreatId_fkey" FOREIGN KEY ("retreatId") REFERENCES "retreats"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "retreat_revisions" ADD CONSTRAINT "retreat_revisions_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "retreat_editions" ADD CONSTRAINT "retreat_editions_retreatId_fkey" FOREIGN KEY ("retreatId") REFERENCES "retreats"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "retreat_editions" ADD CONSTRAINT "retreat_editions_inventoryGroupId_fkey" FOREIGN KEY ("inventoryGroupId") REFERENCES "inventory_groups"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pricing_options" ADD CONSTRAINT "pricing_options_editionId_fkey" FOREIGN KEY ("editionId") REFERENCES "retreat_editions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pricing_options" ADD CONSTRAINT "pricing_options_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "retreat_rooms"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "retreat_inclusions" ADD CONSTRAINT "retreat_inclusions_retreatId_fkey" FOREIGN KEY ("retreatId") REFERENCES "retreats"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "retreat_exclusions" ADD CONSTRAINT "retreat_exclusions_retreatId_fkey" FOREIGN KEY ("retreatId") REFERENCES "retreats"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "retreat_program_days" ADD CONSTRAINT "retreat_program_days_retreatId_fkey" FOREIGN KEY ("retreatId") REFERENCES "retreats"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "retreat_program_activities" ADD CONSTRAINT "retreat_program_activities_dayId_fkey" FOREIGN KEY ("dayId") REFERENCES "retreat_program_days"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "retreat_rooms" ADD CONSTRAINT "retreat_rooms_retreatId_fkey" FOREIGN KEY ("retreatId") REFERENCES "retreats"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "retreat_meals" ADD CONSTRAINT "retreat_meals_retreatId_fkey" FOREIGN KEY ("retreatId") REFERENCES "retreats"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "retreat_teachers" ADD CONSTRAINT "retreat_teachers_retreatId_fkey" FOREIGN KEY ("retreatId") REFERENCES "retreats"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "retreat_extras" ADD CONSTRAINT "retreat_extras_retreatId_fkey" FOREIGN KEY ("retreatId") REFERENCES "retreats"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "retreat_documents" ADD CONSTRAINT "retreat_documents_retreatId_fkey" FOREIGN KEY ("retreatId") REFERENCES "retreats"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "retreat_images" ADD CONSTRAINT "retreat_images_retreatId_fkey" FOREIGN KEY ("retreatId") REFERENCES "retreats"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "retreat_faqs" ADD CONSTRAINT "retreat_faqs_retreatId_fkey" FOREIGN KEY ("retreatId") REFERENCES "retreats"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "retreat_highlights" ADD CONSTRAINT "retreat_highlights_retreatId_fkey" FOREIGN KEY ("retreatId") REFERENCES "retreats"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "retreat_amenities" ADD CONSTRAINT "retreat_amenities_retreatId_fkey" FOREIGN KEY ("retreatId") REFERENCES "retreats"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "retreat_amenities" ADD CONSTRAINT "retreat_amenities_amenityId_fkey" FOREIGN KEY ("amenityId") REFERENCES "amenities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enquiries" ADD CONSTRAINT "enquiries_retreatId_fkey" FOREIGN KEY ("retreatId") REFERENCES "retreats"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enquiries" ADD CONSTRAINT "enquiries_editionId_fkey" FOREIGN KEY ("editionId") REFERENCES "retreat_editions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enquiries" ADD CONSTRAINT "enquiries_pricingOptionId_fkey" FOREIGN KEY ("pricingOptionId") REFERENCES "pricing_options"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enquiries" ADD CONSTRAINT "enquiries_organizerId_fkey" FOREIGN KEY ("organizerId") REFERENCES "organizer_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enquiries" ADD CONSTRAINT "enquiries_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contact_messages" ADD CONSTRAINT "contact_messages_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_posts" ADD CONSTRAINT "journal_posts_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_holds" ADD CONSTRAINT "inventory_holds_editionId_fkey" FOREIGN KEY ("editionId") REFERENCES "retreat_editions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_holds" ADD CONSTRAINT "inventory_holds_pricingOptionId_fkey" FOREIGN KEY ("pricingOptionId") REFERENCES "pricing_options"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_holds" ADD CONSTRAINT "inventory_holds_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "bookings"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_guestId_fkey" FOREIGN KEY ("guestId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_organizerId_fkey" FOREIGN KEY ("organizerId") REFERENCES "organizer_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_retreatId_fkey" FOREIGN KEY ("retreatId") REFERENCES "retreats"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_editionId_fkey" FOREIGN KEY ("editionId") REFERENCES "retreat_editions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_pricingOptionId_fkey" FOREIGN KEY ("pricingOptionId") REFERENCES "pricing_options"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "retreat_rooms"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "booking_guests" ADD CONSTRAINT "booking_guests_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "bookings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "booking_extras" ADD CONSTRAINT "booking_extras_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "bookings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "booking_extras" ADD CONSTRAINT "booking_extras_extraId_fkey" FOREIGN KEY ("extraId") REFERENCES "retreat_extras"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "booking_documents" ADD CONSTRAINT "booking_documents_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "bookings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "commissions" ADD CONSTRAINT "commissions_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "bookings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "commissions" ADD CONSTRAINT "commissions_organizerId_fkey" FOREIGN KEY ("organizerId") REFERENCES "organizer_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "commission_payments" ADD CONSTRAINT "commission_payments_commissionId_fkey" FOREIGN KEY ("commissionId") REFERENCES "commissions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "commission_payments" ADD CONSTRAINT "commission_payments_recordedByUserId_fkey" FOREIGN KEY ("recordedByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "listing_publications" ADD CONSTRAINT "listing_publications_retreatId_fkey" FOREIGN KEY ("retreatId") REFERENCES "retreats"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "listing_publications" ADD CONSTRAINT "listing_publications_organizerId_fkey" FOREIGN KEY ("organizerId") REFERENCES "organizer_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "bookings"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_listingPublicationId_fkey" FOREIGN KEY ("listingPublicationId") REFERENCES "listing_publications"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_recordedByUserId_fkey" FOREIGN KEY ("recordedByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refunds" ADD CONSTRAINT "refunds_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "bookings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refunds" ADD CONSTRAINT "refunds_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "payments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transfers" ADD CONSTRAINT "transfers_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "bookings"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transfers" ADD CONSTRAINT "transfers_listingPublicationId_fkey" FOREIGN KEY ("listingPublicationId") REFERENCES "listing_publications"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transfers" ADD CONSTRAINT "transfers_organizerId_fkey" FOREIGN KEY ("organizerId") REFERENCES "organizer_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transfers" ADD CONSTRAINT "transfers_recordedByUserId_fkey" FOREIGN KEY ("recordedByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "disputes" ADD CONSTRAINT "disputes_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "bookings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_reminders" ADD CONSTRAINT "payment_reminders_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "bookings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "statements" ADD CONSTRAINT "statements_organizerId_fkey" FOREIGN KEY ("organizerId") REFERENCES "organizer_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "email_dispatches" ADD CONSTRAINT "email_dispatches_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "bookings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_retreatId_fkey" FOREIGN KEY ("retreatId") REFERENCES "retreats"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_moderatedById_fkey" FOREIGN KEY ("moderatedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_organizerId_fkey" FOREIGN KEY ("organizerId") REFERENCES "organizer_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "favorites" ADD CONSTRAINT "favorites_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "favorites" ADD CONSTRAINT "favorites_retreatId_fkey" FOREIGN KEY ("retreatId") REFERENCES "retreats"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "newsletter_subscribers" ADD CONSTRAINT "newsletter_subscribers_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
