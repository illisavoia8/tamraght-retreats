# Payment flow — two payments, one price

**Before real collections.** TEST data only. Moroccan company has no Stripe Connect.

## Amounts (one displayed price)

| Share | Recipient | Default | Example €1 000 |
|---|---|---|---|
| Platform 20% | Moroccan company bank (configured, never invented) | Global 20%; retreat override then organizer override then global | €200 |
| Organizer 80% | Organizer, paid **directly by the guest** | Remainder after 20% | €800 |

The 20% **is** the commission. Do **not** invoice the organizer another 20%. Do not add a guest fee to offset commission. Provider split / Revolut / 100%-to-organizer + later invoice are **not** live.

Rates are **not** one % for all products: retreat → organizer → global 20% on **new** bookings only. Frozen snapshots are not rewritten.

## Recipients

- **20%:** company account from admin finance / env (`accountHolder` + `IBAN` + currency + fee/FX rules required). Local seed uses **TEST** labels only.
- **80%:** organizer’s own details, sent only after they are provided. The platform does not invent an organizer IBAN and does not custody retreat funds.

## Due dates

- 20% due when the guest accepts the summary (or immediately if confirmation is inside the window).
- 80% due `balance_due_days_before` (default **30**) days before start.
- If confirmation is **inside that window**, both are due immediately. The booking is not confirmed until **both** are manually verified.
- Deadlines are stored on the booking and frozen on `financialSnapshot.timing` at guest accept.

## Verification

- Email or receipt upload **does not** confirm payment or hold.
- Admin must tick “I verified the company credit” / organizer payment.
- Hold (outside the window) = verified 20%. Confirmed booking inside the window = both verified.

## Confirm rules

1. Guest submits request (signed in) → `REQUESTED` / lifecycle `ENQUIRY`. Not a hold.
2. Host or admin confirms availability → `ACCEPTED` / `AVAILABILITY_CONFIRMED`. Still not a payment.
3. Admin sends summary email.
4. Guest (or admin) records summary accepted → `AWAITING_PAYMENT`.
5. Payment-instruction emails **only if** company bank + organizer commercial agreement + customer terms are all configured.
6. Admin verifies 20% → hold (`HOLD`) if outside the window; otherwise still awaiting 80%.
7. Admin may send 80% instructions (after 20% unless both-due-now).
8. Confirm / hold email after the required share(s) are verified.

## Reject / expiry / cancel / refund

| Event | Effect |
|---|---|
| Decline | `DECLINED`, hold released, guest emailed |
| Expire | Active hold past `expiresAt` → `EXPIRED`, `paymentStatus FAILED`, spots returned. 48h is the **request pay-by / hold** window, not a 48h-before-start notice. |
| Cancel | `CANCELLED`, hold released. Who refunds which share is **written on the booking** — no invented penalty |
| Refund | Admin records amount + confirm checkbox. Not automatic |

## Conflicts with older 20/80 implementations

- `src/lib/payments/split.ts` + `reportExternalPayment` = leftover **per-payment** split (would take 20% of each transfer). Live path uses two-share verify, not this.
- Seed previously had `depositPercent: 30` and `balanceDueDaysBefore: 21` — aligned to 20/80 + 30 days.
- Payout `CONNECTED_ACCOUNT` leftover — seed now `BANK_TRANSFER`.
- `markCommissionPaid` throws: no second 20% invoice.
- Stripe Connect stays disabled for MA.

## Phase 3 status

- **completed** (rules documented; TEST gate seeded; leftover 30%/Connect cleaned in seed)
- **tests passed:** commission math script + pilot (Phase 2/4)
- **blocked:** real company IBAN / official `BOOKING_CONTACT_EMAIL` / production
- **next step:** do not collect live money until legal entity + real bank + official inbox are set outside TEST
