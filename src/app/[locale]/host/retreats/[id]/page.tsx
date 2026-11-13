import { notFound, redirect } from "next/navigation";
import { Container } from "@/components/ui/container";
import { Button, ButtonLink } from "@/components/ui/button";
import { Field, TextAreaField, SelectField } from "@/components/ui/field";
import { Panel } from "@/components/ui/panel";
import { requireSession } from "@/lib/session";
import { prisma } from "@/lib/db";
import { saveRetreatStep, submitRetreat } from "@/actions/organizer";
import { addRetreatDate, updateRetreatDate } from "@/actions/calendar";
import { quoteListingFee } from "@/lib/payments/listing-fees";
import { buildQuote, decimalToNumber, simulateOrganizerNet } from "@/lib/payments/commissions";
import { formatMoney } from "@/lib/utils";
import { paymentsVisibleToUsers } from "@/lib/mvp";
import { HostNav } from "@/components/portal/host-nav";
import { Link } from "@/i18n/navigation";

const showPayments = paymentsVisibleToUsers();
const STEPS = [
  "Basics",
  "Story",
  "Programme",
  "Stay",
  "Dates & prices",
  "Extras",
  "Photos",
  "Conditions",
  showPayments ? "Commission" : "Review",
];

export default async function HostRetreatWizard({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ step?: string }>;
}) {
  const session = await requireSession();
  if (!session) redirect("/sign-in");
  const { id } = await params;
  const query = await searchParams;
  const organizer = await prisma.organizerProfile.findUnique({
    where: { userId: session.user.id },
    include: { commissionOverride: true },
  });
  if (!organizer) redirect("/host");
  const retreat = await prisma.retreat.findFirst({
    where: { id, organizerId: organizer.id },
    include: {
      category: true,
      highlights: true,
      programDays: { orderBy: { dayNumber: "asc" } },
      rooms: true,
      extras: true,
      inclusions: true,
      teachers: { orderBy: { sortOrder: "asc" } },
      editions: { include: { pricingOptions: true }, orderBy: { startDate: "asc" } },
    },
  });
  if (!retreat) notFound();
  const step = Math.min(9, Math.max(1, Number(query.step || retreat.wizardStep || 1)));
  const categories = await prisma.retreatCategory.findMany({ orderBy: { sortOrder: "asc" } });
  const listing = await quoteListingFee({
    organizerId: organizer.id,
    retreatId: retreat.id,
    listingFeeExempt: retreat.listingFeeExempt,
    listingFeeExemptReason: retreat.listingFeeExemptReason,
    publicationDays: retreat.publicationDays,
  });
  const samplePrice = retreat.editions[0]?.pricingOptions[0]?.priceAmount ?? 100000;
  const quote = await buildQuote({
    packageAmount: samplePrice,
    extrasAmount: 0,
    retreatCommissionPercent: decimalToNumber(retreat.commissionRatePercent),
    organizerCommissionPercent: decimalToNumber(organizer.commissionOverride?.ratePercent),
  });
  const net = simulateOrganizerNet(quote);

  return (
    <Container className="max-w-3xl py-12">
      <HostNav current="/host/retreats" />
      <p className="text-xs uppercase tracking-[0.16em] text-orange">Wizard · step {step} of 9</p>
      <h1 className="mt-2 font-display text-4xl text-fuchsia">{retreat.title}</h1>
      <p className="mt-2 text-sm text-muted">Status: {retreat.status}. Publish happens only after admin approval.</p>
      {["PUBLISHED", "PENDING_REVIEW", "SUBMITTED", "IN_REVIEW"].includes(retreat.status) ? (
        <p className="mt-3 rounded-2xl bg-warm px-4 py-3 text-sm">
          This listing is in review or published. Dates and photos stay editable here. Story,
          programme and stay details are routed to Tamraght Retreats admin.
        </p>
      ) : null}
      <div className="mt-4 flex flex-wrap gap-2">
        {STEPS.map((label, index) => (
          <ButtonLink
            key={label}
            href={`/host/retreats/${id}?step=${index + 1}`}
            variant={step === index + 1 ? "primary" : "secondary"}
            className="min-h-10 px-4 text-xs"
          >
            {index + 1}. {label}
          </ButtonLink>
        ))}
      </div>

      {step === 1 ? (
        <form action={saveRetreatStep.bind(null, id, 1)} className="mt-8 space-y-4">
          <Field label="Title" name="title" defaultValue={retreat.title} required />
          <TextAreaField label="Short description" name="shortDescription" defaultValue={retreat.shortDescription ?? ""} />
          <SelectField label="Category" name="categoryId" defaultValue={retreat.categoryId ?? ""}>
            <option value="">Choose</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </SelectField>
          <Field label="Location" name="locationLabel" defaultValue={retreat.locationLabel} />
          <Field label="Languages (comma)" name="languages" defaultValue={retreat.languages.join(",")} />
          <SelectField label="Level" name="level" defaultValue={retreat.level}>
            <option value="ALL_LEVELS">All levels</option>
            <option value="BEGINNER">Beginner</option>
            <option value="INTERMEDIATE">Intermediate</option>
            <option value="ADVANCED">Advanced</option>
          </SelectField>
          <Button type="submit">Save</Button>
        </form>
      ) : null}

      {step === 2 ? (
        <form action={saveRetreatStep.bind(null, id, 2)} className="mt-8 space-y-4">
          <TextAreaField label="Full description" name="fullDescription" defaultValue={retreat.fullDescription ?? ""} />
          <TextAreaField label="Audience" name="audience" defaultValue={retreat.audience ?? ""} />
          <TextAreaField
            label="Highlights (one per line)"
            name="highlights"
            defaultValue={retreat.highlights.map((item) => item.label).join("\n")}
          />
          <TextAreaField
            label="Teachers (one per line: Name | role | bio)"
            name="teachers"
            defaultValue={retreat.teachers
              .map((teacher) => [teacher.name, teacher.role, teacher.bio].filter(Boolean).join(" | "))
              .join("\n")}
          />
          <Button type="submit">Save</Button>
        </form>
      ) : null}

      {step === 3 ? (
        <form action={saveRetreatStep.bind(null, id, 3)} className="mt-8 space-y-4">
          <Field label="Number of days" name="dayCount" type="number" min={1} max={21} defaultValue={retreat.programDays.length || 5} />
          {Array.from({ length: Math.max(retreat.programDays.length, 3) }).map((_, index) => (
            <div key={index} className="rounded-2xl bg-peach p-4">
              <Field
                label={`Day ${index + 1} title`}
                name={`dayTitle_${index + 1}`}
                defaultValue={retreat.programDays[index]?.title ?? ""}
              />
              <TextAreaField
                label="Description"
                name={`dayBody_${index + 1}`}
                defaultValue={retreat.programDays[index]?.description ?? ""}
              />
            </div>
          ))}
          <Button type="submit">Save programme</Button>
        </form>
      ) : null}

      {step === 4 ? (
        <form action={saveRetreatStep.bind(null, id, 4)} className="mt-8 space-y-4">
          <SelectField label="Meal plan" name="mealPlan" defaultValue={retreat.mealPlan}>
            <option value="FULL_BOARD">Full board</option>
            <option value="HALF_BOARD">Half board</option>
            <option value="BREAKFAST">Breakfast</option>
            <option value="NONE">None</option>
          </SelectField>
          <SelectField label="Room style" name="roomStyle" defaultValue={retreat.roomStyle}>
            <option value="MIXED">Mixed</option>
            <option value="PRIVATE">Private</option>
            <option value="SHARED">Shared</option>
          </SelectField>
          <label className="flex gap-2 text-sm">
            <input type="checkbox" name="transferIncluded" defaultChecked={retreat.transferIncluded} />
            Transfer included
          </label>
          <Field label="How many rooms to save" name="roomCount" type="number" defaultValue={Math.max(retreat.rooms.length, 1)} />
          {Array.from({ length: Math.max(retreat.rooms.length, 1) }).map((_, index) => (
            <div key={index} className="rounded-2xl bg-card p-4 ring-1 ring-line">
              <Field label="Room name" name={`roomName_${index + 1}`} defaultValue={retreat.rooms[index]?.name ?? ""} />
              <Field
                label="Occupancy"
                name={`roomOccupancy_${index + 1}`}
                type="number"
                defaultValue={retreat.rooms[index]?.occupancy ?? 2}
              />
            </div>
          ))}
          <Button type="submit">Save stay</Button>
        </form>
      ) : null}

      {step === 5 ? (
        <div className="mt-8 space-y-6">
          <p className="text-sm text-muted">
            Saving an existing date updates that edition. Use “Add another date” only for a new week.
          </p>
          {retreat.editions.map((edition) => (
            <form
              key={edition.id}
              action={updateRetreatDate.bind(null, edition.id)}
              className="space-y-4 rounded-2xl bg-peach p-4"
            >
              <Field
                label="Start"
                name="startDate"
                type="date"
                defaultValue={edition.startDate.toISOString().slice(0, 10)}
              />
              <Field
                label="End"
                name="endDate"
                type="date"
                defaultValue={edition.endDate.toISOString().slice(0, 10)}
              />
              <Field label="Total spots" name="totalSpots" type="number" defaultValue={edition.totalSpots} />
              <SelectField label="Availability" name="availability" defaultValue={edition.availability}>
                <option value="AVAILABLE">Available</option>
                <option value="UNAVAILABLE">Unavailable</option>
              </SelectField>
              <Button type="submit">Update this date</Button>
            </form>
          ))}
          <form
            action={retreat.editions.length ? addRetreatDate.bind(null, id) : saveRetreatStep.bind(null, id, 5)}
            className="space-y-4 rounded-2xl bg-card p-4 ring-1 ring-line"
          >
            <p className="text-sm font-semibold">{retreat.editions.length ? "Add another date" : "First departure"}</p>
            <Field label="Start" name="startDate" type="date" required />
            <Field label="End" name="endDate" type="date" required />
            <Field label="Total spots" name="totalSpots" type="number" defaultValue={10} />
            <Field
              label="Price (EUR)"
              name="price"
              type="number"
              step="0.01"
              defaultValue={((retreat.editions[0]?.pricingOptions[0]?.priceAmount ?? 89000) / 100).toString()}
            />
            <Field
              label="Room price name"
              name="roomPriceName"
              defaultValue={retreat.editions[0]?.pricingOptions[0]?.name ?? "Shared"}
            />
            <SelectField label="Price basis" name="priceBasis" defaultValue={retreat.priceBasis}>
              <option value="PER_PERSON">Per person</option>
              <option value="PER_ROOM">Per room</option>
            </SelectField>
            <Button type="submit">{retreat.editions.length ? "Add date" : "Save departure"}</Button>
          </form>
          <Link href="/host/calendar" className="text-sm text-fuchsia underline">
            Open calendar
          </Link>
        </div>
      ) : null}

      {step === 6 ? (
        <form action={saveRetreatStep.bind(null, id, 6)} className="mt-8 space-y-4">
          <TextAreaField
            label="Inclusions (one per line)"
            name="inclusions"
            defaultValue={retreat.inclusions.map((item) => item.label).join("\n")}
          />
          <Field label="How many extras" name="extraCount" type="number" defaultValue={Math.max(retreat.extras.length, 1)} />
          {Array.from({ length: Math.max(retreat.extras.length, 1) }).map((_, index) => (
            <div key={index} className="rounded-2xl bg-warm p-4">
              <Field label="Extra name" name={`extraName_${index + 1}`} defaultValue={retreat.extras[index]?.name ?? ""} />
              <Field
                label="Price EUR"
                name={`extraPrice_${index + 1}`}
                type="number"
                step="0.01"
                defaultValue={((retreat.extras[index]?.priceAmount ?? 0) / 100).toString()}
              />
            </div>
          ))}
          <Button type="submit">Save extras</Button>
        </form>
      ) : null}

      {step === 7 ? (
        <form action={saveRetreatStep.bind(null, id, 7)} className="mt-8 space-y-4">
          <label className="block text-sm">
            Cover photo
            <input type="file" name="cover" accept="image/*" className="mt-2 block" />
          </label>
          <label className="block text-sm">
            Private attachment
            <input type="file" name="attachment" className="mt-2 block" />
          </label>
          <Button type="submit">Upload</Button>
        </form>
      ) : null}

      {step === 8 ? (
        <form action={saveRetreatStep.bind(null, id, 8)} className="mt-8 space-y-4">
          <p className="text-sm text-muted">
            {paymentsVisibleToUsers()
              ? "Public booking is “Contact us to book”. Instant checkout is not live. The guest 20% holds the reservation after verification; the 80% follows the platform 30-day timing rule (or both immediately if confirmation is inside that window)."
              : "Guests send a request. This is not instant booking and not a payment. Editorial review is required before the listing can appear."}
          </p>
          {paymentsVisibleToUsers() ? (
            <>
              <SelectField label="Booking mode" name="bookingMode" defaultValue={retreat.bookingMode}>
                <option value="REQUEST">Request to book</option>
                <option value="INSTANT">Instant book (not live)</option>
              </SelectField>
              <SelectField label="Payment schedule" name="paymentSchedule" defaultValue={retreat.paymentSchedule}>
                <option value="FULL">Full payment</option>
                <option value="DEPOSIT_BALANCE">Deposit + balance</option>
              </SelectField>
              <Field label="Deposit %" name="depositPercent" type="number" defaultValue={decimalToNumber(retreat.depositPercent) ?? ""} />
              <Field
                label="Balance due days before start"
                name="balanceDueDaysBefore"
                type="number"
                defaultValue={retreat.balanceDueDaysBefore ?? ""}
              />
            </>
          ) : (
            <input type="hidden" name="bookingMode" value="REQUEST" />
          )}
          <TextAreaField label="Conditions" name="conditions" defaultValue={retreat.conditions ?? ""} />
          <Button type="submit">Save conditions</Button>
        </form>
      ) : null}

      {step === 9 ? (
        <div className="mt-8 space-y-4">
          {paymentsVisibleToUsers() ? (
            <>
              <Panel title="Listing publication fee" tone="lilac">
                <p>Duration: {listing.publicationDays} days. Auto-renew: off.</p>
                <p>
                  Fee:{" "}
                  {listing.defined
                    ? listing.exempt
                      ? "Exempt"
                      : formatMoney(listing.amountCents ?? 0, listing.currency)
                    : "Not defined — collection stays off until admin sets an amount or exemption."}
                </p>
                <p className="mt-2 text-sm">{listing.conditions}</p>
                <p className="mt-2 text-sm">If rejected after payment: {listing.rejectedFeeTreatment}.</p>
                <p className="mt-2 text-sm">Paying this fee is not editorial approval.</p>
              </Panel>
              <Panel title="Commission simulation">
                <p>Source: {net.source}. Rate: {net.rate === null ? "unset" : `${net.rate}%`}.</p>
                <p>
                  Example package {formatMoney(samplePrice)} → commission {formatMoney(net.platformCommission)} →
                  organizer share {formatMoney(net.organizerReceivesGross)} → provider costs{" "}
                  {formatMoney(net.providerCosts)} → net {formatMoney(net.organizerNet)}.
                </p>
                <p className="mt-2 text-sm">{quote.howCommissionRecognized}</p>
                <p className="mt-2 text-sm">{quote.whenTransfersHappen}</p>
                <form action={saveRetreatStep.bind(null, id, 9)} className="mt-4 space-y-3">
                  <label className="flex gap-2 text-sm">
                    <input type="checkbox" name="acceptCommission" required />
                    I accept these commission conditions for this listing.
                  </label>
                  <label className="flex gap-2 text-sm">
                    <input type="checkbox" name="acceptCommercialAgreement" required />
                    I accept the two-payment commercial agreement: guests pay 20% to Tamraght Retreats
                    (hold after verification) and 80% to me, due 30 days before start or immediately if
                    within 30 days. The 20% is the commission, not a second invoice.
                  </label>
                  <Button type="submit">Accept and continue</Button>
                </form>
              </Panel>
            </>
          ) : (
            <Panel title="Editorial review" tone="lilac">
              <p className="text-sm">
                Submit this listing for manual approval. Payment instructions and listing fees stay
                hidden for this private preview.
              </p>
            </Panel>
          )}
          <form action={submitRetreat.bind(null, id)}>
            <Button type="submit">Submit for editorial review</Button>
          </form>
          <ButtonLink href={`/host/retreats/${id}/preview`} variant="ghost">
            Preview
          </ButtonLink>
        </div>
      ) : null}
    </Container>
  );
}
