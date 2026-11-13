# Tamraght Retreats — MVP audit

**Date:** 2026-11-05  
**Workspace:** `C:\Users\Utente\TamraghtRetreats\tamraght-retreats` (TamraghtRetreats.com only; Visitamraght not in this tree)  
**Verified:** source on disk + `.env.example` / local env keys (values not copied here) + Prisma schema + routes.  
**Not verified at audit time:** running Postgres, `next dev`, production host, DNS, live email delivery.  
**Rule used throughout:** code on disk ≠ working. Locale ≠ production.

Graphic identity (fuchsia/orange, existing fonts/logos) is already in `src/app/[locale]/layout.tsx` and `src/components/brand/logo.tsx`. This audit does not recommend restyling.

Payments: two-share 20/80 instruction code exists and must stay **disabled and hidden** from guests/organizers for this MVP. Do not activate Stripe, company IBAN collection, or public launch.

---

## How to read statuses

| Status | Meaning |
|---|---|
| Working | Implemented and wired to DB/auth; expected to run once local Postgres + migrate + seed succeed |
| Partially working | Real code path exists but incomplete, gated, or diverges from the MVP journey |
| UI or mock data only | Screen exists but uses fallbacks, mailto, or seed-only assumptions |
| Broken | Logic contradicts the required journey or will fail a user path |
| Missing | No usable surface |
| Requires backend configuration | Code exists but needs env, Docker, email, or admin action |

---

## Locale vs production

| Surface | Locale (this workspace) | Production |
|---|---|---|
| App | Next.js 16 App Router in `src/`. `npm run dev` → `http://localhost:3000` if started | **Not present in this repo.** No deploy config, no public host verified |
| Database | Docker Compose Postgres 16, `DATABASE_URL` localhost | **Not verified.** No production `DATABASE_URL` in committed files |
| Auth | Better Auth email/password | **Not verified** |
| Email | Console fallback when `RESEND_API_KEY` is empty | **Not configured** |
| Indexing | `robots.ts` **allows** `/` and sitemap; layout `index: true` | Must not launch; noindex required |
| Payments | Stripe adapters present; capability marked unavailable for MA; instruction emails gated | Must stay off |
| Customers | Seed demo users only (`isDemo: true`) | Do not import Visitamraght customers |

---

## Classification by area

### Database

| Item | Status | Evidence | Gap |
|---|---|---|---|
| Prisma + PostgreSQL schema | **Working** (code) | `prisma/schema.prisma`, migrations `step2`, `marketplace_split`, `two_payments_one_price` | Runtime apply not verified until Docker/migrate |
| Docker Compose | **Requires backend configuration** | `docker-compose.yml` | Docker Desktop must be running |
| Organizer statuses Draft / Pending review / Approved / Rejected / Suspended | **Partially working** | `OrganizerStatus` already matches | Profile created only on approve; pending profile not stored as its own row; missing contacts/gallery/welfare notes |
| Retreat statuses Draft / Pending review / Published / Rejected / Archived | **Partially working** | `RetreatStatus` has DRAFT, SUBMITTED, IN_REVIEW, CHANGES_REQUESTED, PUBLISHED, SUSPENDED, ARCHIVED | Missing **PENDING_REVIEW** and **REJECTED**. Submit uses SUBMITTED. Reject archives instead of REJECTED |
| Request statuses New / Contacted / In review / Approved / Declined / Confirmed / Closed | **Partially working** | `Enquiry` is the request-shaped table (`EN-` refs). `Booking` is a parallel paid path | Enquiry statuses do not match the MVP set. Customer account lists Bookings, not Enquiries |
| Animal-welfare records | **Missing** | Only `Retreat.animalTourism` boolean; catalogue **hides** those rows | No declaration, identity, admin review, or badge-after-approval |
| Manual dates / availability | **Partially working** | `RetreatEdition` + spots + SCHEDULED/SOLD_OUT/CANCELLED | No available/unavailable flag. Host wizard **deletes all editions** when saving one date. Expired dates not auto-unavailable |
| Restore plan | **Missing** | Previous audit mentioned `pg_dump`; no script in repo | Required before new migration |

### Deploy / private preview

| Item | Status | Evidence | Gap |
|---|---|---|---|
| Local Next | **Requires backend configuration** | `package.json` scripts `dev`, `db:up` | Must start Docker + migrate + seed + `npm run dev` |
| Public launch / DNS | **Missing** (intentionally) | README localhost only | Do not change DNS |
| robots noindex | **Broken** vs MVP | `src/app/robots.ts` allows `/`; layout metadata `index: true`; sitemap lists public URLs | Need noindex/nofollow, empty/disallow sitemap, `X-Robots-Tag` |
| Test data labeling | **Partially working** | Seed titles `DEMO — …`, `isDemo` | Only one published retreat; skate/culture categories exist but have **no listed retreats** |

### Auth

| Item | Status | Evidence | Gap |
|---|---|---|---|
| Register / login / logout | **Working** (code) | Better Auth, `AuthForm`, header session | Email verification required; without Resend, link is console-only. Local MVP testing is blocked unless verification is relaxed or tester reads the console |
| Recover access | **Partially working** | `requestPasswordReset` on `/reset-password` | No token + new-password confirm UI (email link lands on the request form) |
| Admin cannot self-assign | **Working** | `isAdmin` `input: false` | — |
| Middleware | **Partially working** | Cookie required for `/account` `/host` `/admin` | Cookie ≠ admin. Pages call `requireAdmin` (good). Non-admin with a session hitting `/admin` is redirected by the page, not middleware |

### Organizer profiles

| Item | Status | Evidence | Gap |
|---|---|---|---|
| Application + manual approval | **Partially working** | `become-an-organizer`, `reviewApplication`, host portal blocked until APPROVED | Organizer cannot self-publish retreats (good). Application form omits website/socials/facebook/welfare |
| Public profile (name, description, logo+gallery, Tamraght location, contacts, socials, associated retreats, verification, welfare, admin notes) | **Missing** | No `/organizers/[slug]` route. `logoImageId` unused. No gallery model | Need public profile + admin notes + welfare |
| Cannot self-publish | **Working** | `submitRetreat` sets SUBMITTED, never PUBLISHED | Align status name to PENDING_REVIEW |

### Retreat listings

| Item | Status | Evidence | Gap |
|---|---|---|---|
| Fields (organizer, title, slug, descriptions, type, location, dates, duration, price, languages, group size, included/excluded, images, availability, publication, welfare) | **Partially working** | `Retreat` + related tables cover most | Group size inferred from edition spots. Welfare compliance missing. Images optional in seed (placeholder UI) |
| Types including Skate and Culture | **Partially working** | Homepage fallback cubes include skate + culture. Seed categories include both | Home DB query `take: 10` includes them. Catalogue only shows a type if a **listed** retreat exists — skate/culture listings missing |
| Catalog = approved + published only | **Partially working** | `listedWhere()` requires `isListed`, `PUBLISHED`, `animalTourism: false` | Approve path also requires listing-fee satisfaction. MVP should list after **editorial** approval, not a fee. Unpublished drafts are hidden (good) |

### Catalog and filters

| Item | Status | Evidence | Gap |
|---|---|---|---|
| DB-powered catalogue | **Working** (code) | `searchRetreats` | Needs running DB |
| Combinable filters: type, month/date, duration, price, language | **Partially working** | `FilterForm` has extra filters; **catalogue page does not render it**. Page form has type/dates/durationMin/priceMax/guests. Language not on the page form. No month. Search panel sends `category` not `type` (page maps both) | Unify URL params; add month + language; reset all; preserve query on pagination |
| Persist in URL when returning from detail | **Partially working** | Filters live in query string; browser Back works | Pagination links drop all filters (`/retreats?page=2`) |
| Loading / empty / error | **Partially working** | Empty copy exists. Home catches DB errors. Catalogue page will throw if DB is down | Need `loading.tsx` / `error.tsx` |
| Hide unpublished | **Working** (code) | `listedWhere` | — |
| Responsive | **Partially working** | Grid + mobile filter drawer exist, but drawer unused on catalogue page | Wire the same form on mobile |

### Retreat detail pages

| Item | Status | Evidence | Gap |
|---|---|---|---|
| Gallery, title, organizer name, location, dates, duration, price, description, included/excluded | **Partially working** | `retreats/[slug]/page.tsx` | Gallery is cover-only (no extra images UI). Organizer is text, **not a profile link**. Languages and group size not shown. Duration only in departures list |
| Availability | **Partially working** | Scheduled editions listed | Expired/sold-out not filtered from selectable request dates |
| Animal-welfare indicator | **Missing** | Hidden listings if `animalTourism` | Badge must appear **only after manual admin approval** |
| Request CTA | **Partially working** | Card and detail link to `/book` (wizard + 20/80 copy + `placeBooking`) | Must be request-only; hide payment instructions |
| 20/80 / mailto | **Broken** vs MVP | `ContactToBook` + `GUEST_CONTACT_TO_BOOK_COPY` on cards and detail | Hide from users; keep code |

### Request flow (not instant booking, not real payments)

| Item | Status | Evidence | Gap |
|---|---|---|---|
| Visitor request form (date, participants, name, email, country, WhatsApp, notes, terms, welfare) | **Missing** | Wizard asks room/extras/dietary and creates a **Booking** with holds and two-share snapshots | Need `/request` journey. Country + WhatsApp + welfare checkbox absent |
| Confirmation + account history | **Partially working** | Booking confirmation in account | Enquiries are not in the customer account. Booking emails/receipts must not auto-confirm — current booking path can still move lifecycle toward payment |
| Statuses | **Partially working** | Enquiry NEW…CLOSED; Booking REQUESTED… | Not the required seven statuses |
| Server validation, unique ref, duplicate rate-limit | **Partially working** | Booking `alreadyOpen` + `TR-` refs; Enquiry `EN-` refs, **no duplicate limit**, weak validation | Rate-limit + Zod on the request path |
| Email/receipt does not auto-confirm | **Working** for two-share (manual verify) | Payment instructions gated | Still too close to a booking. MVP request must stay a request |
| 20/80 instruction code | **Partially working** | Gated by bank + terms + agreement | **Visible** in guest UI. Must stay disabled **and hidden** |

### Customer account

| Item | Status | Evidence | Gap |
|---|---|---|---|
| Register / login / logout | **Working** (code) | See Auth | Verification friction locally |
| Own requests only (IDOR) | **Working** for bookings | `findFirst({ id, guestId })` | Must apply the same to Enquiry/request IDs |
| Request detail + status | **Missing** | Account shows booking + payment columns | Dedicated requests list/detail without payment UI |

### Admin (server-enforced)

| Item | Status | Evidence | Gap |
|---|---|---|---|
| Review organizers approve/reject | **Partially working** | Applications only | No suspend-from-profile, no welfare review, no gallery/contacts editor, no admin notes field dedicated to the profile |
| Create/edit retreats | **Partially working** | Host wizard; admin only moderates | Admin cannot create a listing or edit dates from `/admin` |
| Approve/reject listings | **Partially working** | `reviewRetreat` | Reject → ARCHIVED; fee can block `isListed` |
| Manage dates / availability | **Missing** (admin) | Host step 5 wipes editions | Admin calendar CRUD needed |
| View/update requests + internal notes | **Partially working** | Admin bookings page lists last 20 enquiries as text | No status updater, no notes, mixed with payment buttons |
| Animal-welfare review / suspend non-compliant | **Missing** | — | — |
| Server enforcement | **Working** (pattern) | `requireAdmin` on admin actions | Keep; do not rely on hidden buttons |

### Calendar / availability

| Item | Status | Evidence | Gap |
|---|---|---|---|
| Manual add/edit/remove, available/unavailable, places | **Partially working** | Editions + spots | Host save replaces all dates. No unavailable flag. No admin calendar |
| Expired auto-unavailable | **Missing** | Filter is `status: SCHEDULED` only | Past `startDate` still selectable |
| External calendar sync | **Working** as absent | None | Do not add |

### Animal-welfare

| Item | Status | Evidence | Gap |
|---|---|---|---|
| Organizer acceptance + listing confirmation + date + identity + admin review + reason | **Missing** | — | New declaration model |
| Badge only after manual approval | **Missing** | — | — |

### Desktop / mobile

| Item | Status | Evidence | Gap |
|---|---|---|---|
| Responsive layout | **Partially working** | Tailwind grids, mobile header menu | Mobile header omits Admin link. Catalogue filters not in a mobile sheet on the live page |
| End-to-end journey | **Not verified at runtime** | No automated e2e in repo | Must exercise after local start |

---

## Required MVP journey (target)

`Catalog → Filters → Retreat details → Request → Customer account → Admin management`

At audit time this journey **does not** complete: the public CTA opens a payment-aware booking wizard; requests are not first-class in the customer account; animal-welfare and noindex are missing; skate/culture have no published rows.

---

## Restore plan (before the MVP migration)

1. If Postgres is up: `pg_dump` `tamraght_retreats` to `backups/pre-mvp-<timestamp>.sql`.  
2. Apply Prisma migrate (additive enums/columns/tables only — no drop of booking/payment tables).  
3. On failure: restore the dump; do **not** `prisma migrate reset` or drop volumes unless the database contains only local seed.  
4. Payment/booking tables stay in place but unused by the public MVP path.

---

## Implementation notes (this cycle)

- Reuse Prisma, Better Auth, Next App Router. No parallel app.
- Keep 20/80, Stripe, and booking-hold code in the tree; hide it from guest/organizer UI; do not send payment-instruction emails.
- Seed only clearly labeled TEST/DEMO organizers and retreats. No real customers, no invented live IBANs.

---

## Post-implementation re-audit (2026-11-06)

Runtime: embedded Postgres on `localhost:5432` + Next.js at `http://localhost:3000`. Production still absent.

| Area | Now | Evidence |
|---|---|---|
| Database | **Working** (local) | Migration `20261105140000_mvp_requests_welfare` applied; cluster recovered after an unclean stop |
| Private preview / noindex | **Working** (local) | `robots.txt` Disallow `/`, `X-Robots-Tag`, layout `index: false`, empty sitemap |
| Auth | **Working** (local) | Register/login/reset UI; email verification skipped unless `RESEND_API_KEY` is set |
| Organizer profiles | **Working** | Draft / Pending review / Approved / Rejected / Suspended; public profile only if approved; admin notes + welfare |
| Listings | **Working** | Draft / Pending review / Published / Rejected / Archived; catalog only approved+published; skate + culture seeded |
| Catalog filters | **Working** | Combinable type/month/dates/duration/price/language; URL persistence; loading/empty/error |
| Detail + request | **Working** | Request CTA, no 20/80 copy, welfare badge only if approved, expired dates not selectable |
| Requests | **Working** | RQ- refs, statuses New→Closed, duplicate window, email is not confirmation |
| Customer account | **Working** | Own requests only; IDOR returns 404 for another user’s request |
| Admin | **Working** | Organizers, listings, calendar, requests, welfare, server `requireAdmin` |
| Calendar | **Working** | Manual add/edit/remove; available/unavailable; expired auto-unavailable |
| Animal-welfare | **Working** | Organizer + listing + request declarations; badge after admin approval |
| Payments UI | **Working** as hidden | Guest/host/admin payment routes redirect; 20/80 code stays in tree |
| Production deploy | **Missing** (intentional) | No DNS, no public launch |
| Unpublished HTTP status | **Partially working** | Unpublished slug does not render listing content; Next currently answers **200** with the not-found shell instead of HTTP 404 |
