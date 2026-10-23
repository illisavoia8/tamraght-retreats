# Tamraght Retreats

Independent retreat marketplace for Tamraght. This project is not affiliated with any other tourism brand.

## Payment model (two payments, one price)

Guests contact us by email to check availability. After confirmation they pay **20% of the total** to the Moroccan company account and **80% directly to the organizer**. Example: €1000 → €200 platform + €800 organizer. The displayed total does not change. The 20% **is** the commission; organizers are **not** invoiced a second 20%.

**Timing**
- The 20% holds the reservation only after **manual** verification of the company credit. Email or a receipt upload does not confirm.
- The 80% is due **30 days before** the retreat start (configurable `balance_due_days_before`, default 30).
- If confirmation is **within that window**, both payments are due immediately. The booking is not confirmed until both are verified.

**Deadlines** are stored on the booking (`platformShareDueAt`, `organizerShareDueAt`, `bothPaymentsDueImmediately`, `balanceDueDaysBeforeSnapshot`) and frozen on `financialSnapshot.timing` when the guest accepts the summary.

- **Live:** enquiry email (“Contact us to book”), catalogue, organizer apply/wizard, admin moderation, two-share backoffice, 20% default on **new** records. Payment-instruction emails stay **off** until company bank details, organizer agreement, and customer terms are configured.
- **Disabled / hidden:** hosted checkout, Stripe Connect split, automatic bank verification, financial-onboarding UI, Revolut personal payouts, 100%-to-organizer + later invoice, auto 20% withhold.
- **Overrides:** retreat → organizer → global 20% for new bookings only. Old snapshots are not rewritten.
- **Listing fee:** separate from booking payments and from editorial approval. Auto-renew is off.

## Local setup

1. Copy environment variables:

```bash
cp .env.example .env
```

2. Set `BETTER_AUTH_SECRET` to a long random string.

3. Start PostgreSQL (Docker Desktop must be installed and running):

```bash
docker compose up -d
```

If Docker is not available, install PostgreSQL 16 locally and keep `DATABASE_URL` pointed at `tamraght_retreats`.

4. Install, migrate, seed:

```bash
npm install
npx prisma migrate dev --name step2
npm run db:seed
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Demo accounts (seed):

- `admin@tamraghtretreats.com` / `ChangeMeAdmin10`
- `organizer@example.com` / `ChangeMeHost10`
- `guest@example.com` / `ChangeMeGuest10`

If you register a new user, set `users.isAdmin = true` to grant admin.

Hold expiry can be triggered with `POST /api/cron/expire-holds` (send `x-cron-secret` when `CRON_SECRET` is set). Bookings pages also expire holds on load.

## Email

If `RESEND_API_KEY` is empty, messages are printed in the server console. Dispatches are idempotent; admin can resend without repeating side effects of the original event.

## Legal

Add the Moroccan operating company name to `LEGAL_ENTITY_NAME` for privacy, terms and invoices. Do not put a founder’s personal name on public pages unless the law requires it.
