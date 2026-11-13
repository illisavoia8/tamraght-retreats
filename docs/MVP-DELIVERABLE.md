# Tamraght Retreats — private MVP deliverable

**Date:** 2026-11-06  
**Workspace:** `C:\Users\Utente\TamraghtRetreats\tamraght-retreats`  
**Scope:** TamraghtRetreats.com only. Visitamraght was not touched.  
**Launch:** private preview only. No public launch, no DNS change, no real payments, no Visitamraght customer import.

---

## Private preview URL

**http://localhost:3000**

This is the running Next.js app (existing `next dev` on port 3000). Keep embedded Postgres running (`npm run db:embedded`) or the preview dies.

TEST logins (seed data only, not real customers):

| Role | Email | Password |
|---|---|---|
| Admin | `admin@tamraghtretreats.com` | `ChangeMeAdmin10` |
| Organizer | `organizer@example.com` | `ChangeMeHost10` |
| Guest | `guest@example.com` | `ChangeMeGuest10` |
| Pending organizer | `pending-organizer@example.com` | `ChangeMeHost10` |

Graphic identity is unchanged (fuchsia/orange logos and existing fonts).

---

## Features completed

End-to-end journey on the private preview:

**Catalogue → combined filters → retreat details → request → customer account → admin**

- Organizer profiles: name, description, logo/gallery, Tamraght location, contacts, website/socials, associated retreats, verification status, animal-welfare declaration, admin review notes.
- Organizer statuses: Draft, Pending review, Approved, Rejected, Suspended. Organizers cannot self-publish.
- Retreat listings with those fields plus type, dates, duration, price, languages, group size, included/excluded, images, availability, publication status, welfare.
- Listing statuses: Draft, Pending review, Published, Rejected, Archived. Catalogue shows only approved + published.
- Skate and Culture types on homepage cubes and in catalogue filters, with labelled DEMO listings.
- DB-powered combinable filters: type, month/date, duration, price range, language. Reset all. Query string persists when opening a detail page. Loading / empty / error states.
- Detail pages: gallery, organizer, Tamraght location, dates, duration, price, full description, included/excluded, languages, group size, organizer profile link, availability, request CTA. Animal-welfare badge only after manual admin approval. Expired/unavailable dates are not selectable.
- Request flow (not instant booking, not payment): available date, participants, name, email, country, WhatsApp, notes, terms + animal-welfare, unique `RQ-` reference, 24h duplicate limit, confirmation that is **not** a booking. Statuses: New, Contacted, In review, Approved, Declined, Confirmed, Closed.
- Customer account: register, login/out, recover access (reset email is console-only unless Resend is configured), own requests only (IDOR-proof).
- Admin (server-enforced): organizer approve/reject/suspend, create/edit retreats, approve/reject listings, manage dates/availability, view/update requests + internal notes, animal-welfare review, suspend non-compliant content.
- Manual calendar only. No external calendar sync. Expired start dates auto-unavailable.
- Animal-welfare stored on organizer, listing, request, and declaration records. Badge only after admin approval.
- Private preview: `robots.txt` Disallow `/`, `X-Robots-Tag: noindex, nofollow, noarchive`, layout metadata noindex, empty sitemap.
- 20/80 payment-instruction code stays in the tree but is **disabled and hidden** from guests, organizers, and the admin MVP nav. `/book` redirects to `/request`. Booking/finance screens redirect.

---

## Architecture and database

- **App:** Next.js 16 App Router + next-intl (English, locale prefix as-needed) + existing Prisma / Better Auth stack. No parallel app.
- **Requests:** reuse `Enquiry` (`RQ-` public refs). `Booking` / two-share / Stripe remain unused on the public path.
- **Auth:** Better Auth email/password. Email verification is required only when `RESEND_API_KEY` is set (local testing is otherwise unblocked).
- **DB:** PostgreSQL via `embedded-postgres` at `data/pg-cluster` on port 5432, database `tamraght_retreats`. Docker was not available on this machine.
- **MVP switch:** `src/lib/mvp.ts` (`paymentsVisibleToUsers: false`, `noindex: true`).

Principal new/extended models: `OrganizerProfile` contacts + welfare, `OrganizerImage`, `Retreat` pending/rejected + group size + welfare, `RetreatEdition.availability`, `Enquiry` request statuses + country/WhatsApp/terms/welfare/admin notes, `AnimalWelfareDeclaration`.

---

## Migrations created

| Migration | Purpose |
|---|---|
| `prisma/migrations/20261105140000_mvp_requests_welfare/migration.sql` | Additive: request statuses, organizer contacts, edition availability, animal-welfare tables/columns. No booking/payment tables dropped. |

Earlier marketplace migrations (`step2`, `marketplace_split`, `two_payments_one_price`) remain in place.

**Restore:** the cluster survived an unclean stop by WAL recovery. There is no `pg_dump` on this Windows session because Docker/`pg_dump` were not on PATH. Before a destructive change, dump `tamraght_retreats` to `backups/` (gitignored). Do not `prisma migrate reset` unless the database is only local seed.

---

## Required env vars (names only)

Copy `.env.example`. Do not commit `.env`. Values are not listed here.

| Name | Role |
|---|---|
| `DATABASE_URL` | Postgres connection |
| `BETTER_AUTH_SECRET` | Auth signing secret |
| `BETTER_AUTH_URL` | Auth base URL (`http://localhost:3000` for this preview) |
| `NEXT_PUBLIC_SITE_URL` | Public site URL for the preview |
| `NEXT_PUBLIC_SITE_NAME` | Display name |
| `RESEND_API_KEY` | Optional. Empty = emails log to the server console |
| `EMAIL_FROM` | Optional From header |
| `BOOKING_CONTACT_EMAIL` | Leave empty; do not invent an inbox |
| `COMPANY_BANK_*` | Leave empty; do not invent IBANs |
| `LEGAL_ENTITY_*` | Optional legal copy |
| `STRIPE_*` / `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Leave empty. Do not enable live payments |
| `CRON_SECRET` | Unused for this MVP |

---

## Tests and results

### Visual journey (desktop-width tab + mobile chrome)

Exercised on `http://localhost:3000`:

- Catalogue showed 3 published DEMO listings (skate, yoga, culture). Mobile **Filters** button present.
- Combined URL filters `?type=skate&language=English` returned the skate week only.
- Skate detail: gallery, organizer link, Tamraght location, dates, duration, price, languages, group size, included/excluded, **Animal-welfare reviewed** badge, request CTA, no payment copy.
- Request form: available date only, participants, name/email, country, WhatsApp, notes, terms + five welfare statements.
- Invalid submit stayed on the form (HTML5 focused Country).
- Valid guest submit created **RQ-2026-000001**. Console email said this is not a booking or payment. Confirmation page showed the same.

### Authenticated HTTP smoke (`npm run mvp:smoke`)

33/34 originally; unpublished-content check is the remaining HTTP-status nuance below.

Passed: home, catalogue, hide unpublished from catalogue, skate/culture types, combined filters, empty filters, robots noindex, account/admin auth gates, three published details + request pages with no 20/80 copy, guest login, guest sees **RQ-2026-000001**, guest booking screens redirect, organizer login, **IDOR 404** on another user’s request, host finance hidden, admin dashboard/organizers/retreats (calendar UI)/requests/pending organizer, request status moved to **Contacted** and visible to the guest record.

### Unpublished listing

`/retreats/demo-pending-surf-draft` does **not** show the listing, request CTA, or pending title. Next currently answers **200** with the private layout/not-found shell rather than HTTP 404. Catalogue still omits it.

---

## Remaining blockers

- **Embedded Postgres must stay up.** Docker Desktop is not on PATH. If the cluster process exits, restart with `npm run db:embedded` (do not wipe `data/pg-cluster`).
- **Next on port 3000** is the preview. Port 3001 may still hold an unrelated static preview (404). Auth URLs in `.env` point at 3000.
- **Transactional email** is console-only until Resend is configured. Password-reset tokens therefore cannot be delivered to a real inbox in this preview.
- **Unpublished slug HTTP status** is 200 not 404 (content is still hidden).
- **No production host.** Do not point DNS or index this preview.

---

## Known limitations

- 20/80 / Stripe / booking-hold code remains in the repository for a later milestone; guest and organizer UI hides it.
- Reset-password confirm UI exists when the email link includes `?token=`; without Resend the token is only in the server log.
- Admin/editor can still reach legacy `/admin/bookings` and `/admin/finance` URLs, which redirect away while payments are hidden.
- Filter Apply uses a full navigation (`window.location`) so the query string always lands in the URL.
- Seed data is labelled DEMO/TEST only. Do not treat it as live inventory or real customers.
- No automated Playwright suite; verification is the smoke script plus the visual request journey.

---

## Recommended next milestone

Stand up a **private hosted preview** (Docker Postgres or managed Postgres, same noindex, still no DNS cutover and no live payments). Add Resend so password recovery and request receipts leave the console. Then, only after the request journey is signed off, decide whether to enable the existing 20/80 instruction path behind the MVP switch.
