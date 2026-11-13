# Extension notes — after the pilot

Write these only after the overnight-retreat request → two-share path works. Do **not** build them in the same cycle as the first confirmed TEST booking.

## Workshop vs overnight retreat

| | Workshop / lesson / day experience | Overnight retreat |
|---|---|---|
| Inventory | Slots / tickets, often per session | Rooms + edition spots + optional shared inventory group |
| Stay | No nights; no room occupancy | Nights, rooms, meal plan |
| 20/80 | Same commercial rule **unless** a product override is set | Same |
| Confirmation | Still manual unless a future product opts into `INSTANT` | Default `REQUEST` — availability is not instant inventory |
| Search | Time-of-day / duration hours | Date range, nights, rooms |

Keep one `Retreat` model only if a `kind` (or category) distinguishes workshop vs stay. Do not fork a second app.

## Experiences / lessons

- Reuse `RetreatEdition` + `PricingOption` (PER_PERSON tickets).
- Do not copy the booking wizard. Add a `productKind` and hide room/meal fields.
- Same request → accept → 20/80 path unless a founder rule says otherwise for that product.

## Retreats with rooms

- `RetreatRoom` + `PricingOption.roomId` already exist.
- Next: remaining spots **per room type**, not only edition-level.
- Shared inventory groups already decrement together — keep that for multi-edition room pools.

## Search / filters

- Catalogue filters exist on listed retreats (`src/lib/catalogue.ts`).
- Extend with `productKind`, nights, room occupancy — still server-side.
- Do not show unpublished / unpaid listing / animal-tourism rows.

## Partner area

- Host portal exists (retreats, bookings accept/decline, finance, commercial agreement).
- Next: organizer-owned 80% instruction template (their IBAN, never invented by the platform).
- Statements already have a model; do not rebuild payouts as Connect.

## Configurable commissions

- Already: retreat override → organizer override → global 20%.
- Next: per-category or per-kind defaults **without** rewriting accepted snapshots.
- Keep “no second 20% invoice” as a hard rule.

## Reviews after completed stays

- `submitReview` only if `status === COMPLETED`; admin moderation already exists.
- Next: prompt after `completedAt`, one review per booking, no review on `HOLD` / `CANCELLED`.

## Phase 5 status

- **completed** (notes only; no product expansion in this cycle)
- **tests passed:** n/a
- **blocked:** none for notes
- **next step:** ship rooms-per-type inventory only after the overnight pilot stays green
