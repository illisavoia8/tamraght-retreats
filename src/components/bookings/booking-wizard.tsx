"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, TextAreaField } from "@/components/ui/field";
import { ContactToBook } from "@/components/bookings/contact-to-book";
import { placeBooking } from "@/actions/bookings";
import { Link } from "@/i18n/navigation";
import { formatMoney } from "@/lib/utils";
import { formatDateRange } from "@/lib/format";
import { splitTwoShare } from "@/lib/money";
import { guestPaymentTimingCopy } from "@/lib/payments/copy";
import { retreatPublicUrl } from "@/lib/email/booking-contact";

type Extra = {
  id: string;
  name: string;
  priceAmount: number;
  perPerson: boolean;
  currency: string;
};

type Option = {
  id: string;
  name: string;
  occupancy: number;
  priceAmount: number;
  currency: string;
  priceBasis: string;
  remainingSpots: number | null;
  roomId: string | null;
};

type Edition = {
  id: string;
  startDate: string;
  endDate: string;
  remainingSpots: number;
  pricingOptions: Option[];
};

export function BookingWizard({
  retreatId,
  slug,
  title,
  extras,
  editions,
  defaultName,
  defaultEmail,
  officialEmail,
  windowDays = 30,
  signedIn = false,
  bookingMode = "REQUEST",
}: {
  retreatId: string;
  slug: string;
  title: string;
  extras: Extra[];
  editions: Edition[];
  defaultName: string;
  defaultEmail: string;
  officialEmail: string | null;
  windowDays?: number;
  signedIn?: boolean;
  bookingMode?: "REQUEST" | "INSTANT";
}) {
  const [step, setStep] = useState(1);
  const [editionId, setEditionId] = useState(editions[0]?.id ?? "");
  const [guestCount, setGuestCount] = useState(1);
  const [optionId, setOptionId] = useState(editions[0]?.pricingOptions[0]?.id ?? "");
  const [extraIds, setExtraIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [recorded, setRecorded] = useState<string | null>(null);
  const [bookingHref, setBookingHref] = useState<string | null>(null);

  const edition = editions.find((item) => item.id === editionId) ?? editions[0];
  const option = edition?.pricingOptions.find((item) => item.id === optionId) ?? edition?.pricingOptions[0];

  const quote = useMemo(() => {
    if (!option) return null;
    const rooms =
      option.priceBasis === "PER_ROOM"
        ? Math.max(1, Math.ceil(guestCount / Math.max(1, option.occupancy)))
        : guestCount;
    const packageAmount =
      option.priceBasis === "PER_ROOM" ? option.priceAmount * rooms : option.priceAmount * guestCount;
    const extrasAmount = extras
      .filter((extra) => extraIds.includes(extra.id))
      .reduce((sum, extra) => sum + extra.priceAmount * (extra.perPerson ? guestCount : 1), 0);
    const total = packageAmount + extrasAmount;
    const shares = splitTwoShare(total, 20);
    return {
      packageAmount,
      extrasAmount,
      total,
      platform: shares.platformAmount,
      organizer: shares.organizerAmount,
    };
  }, [option, guestCount, extraIds, extras]);

  function next() {
    setError(null);
    if (step === 1 && !editionId) return setError("Choose dates.");
    if (step === 3 && !optionId) return setError("Choose a room.");
    setStep((value) => value + 1);
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    const data = new FormData(event.currentTarget);
    data.set("retreatId", retreatId);
    data.set("editionId", editionId);
    data.set("pricingOptionId", optionId);
    data.set("guestCount", String(guestCount));
    extraIds.forEach((id) => data.append("extraId", id));
    const result = await placeBooking(data);
    setPending(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    setRecorded(result.ref ?? "Request recorded");
    if (result.id) {
      setBookingHref(`/account/bookings/${result.id}`);
      window.location.assign(`/account/bookings/${result.id}`);
    }
  }

  const steps = ["Dates", "Guests", "Room", "Extras", "Summary", "Contact"];
  const datesLabel = edition ? formatDateRange(new Date(edition.startDate), new Date(edition.endDate)) : undefined;

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <ol className="flex flex-wrap gap-2 text-xs">
        {steps.map((label, index) => (
          <li
            key={label}
            className={`rounded-full px-3 py-1 ${index + 1 === step ? "bg-fuchsia-deep text-white" : "bg-peach text-ink"}`}
          >
            {index + 1}. {label}
          </li>
        ))}
      </ol>

      {step === 1 ? (
        <div className="grid gap-3">
          {editions.map((item) => (
            <label key={item.id} className="flex items-center justify-between rounded-2xl bg-peach px-4 py-4">
              <span>
                <input
                  type="radio"
                  name="editionChoice"
                  checked={editionId === item.id}
                  onChange={() => {
                    setEditionId(item.id);
                    setOptionId(item.pricingOptions[0]?.id ?? "");
                  }}
                  className="mr-3"
                />
                {formatDateRange(new Date(item.startDate), new Date(item.endDate))}
              </span>
              <span className="text-sm">{item.remainingSpots} spots</span>
            </label>
          ))}
        </div>
      ) : null}

      {step === 2 ? (
        <Field
          label="Guests"
          type="number"
          min={1}
          max={edition?.remainingSpots ?? 20}
          value={guestCount}
          onChange={(event) => setGuestCount(Number(event.target.value))}
        />
      ) : null}

      {step === 3 && edition ? (
        <div className="grid gap-3">
          {edition.pricingOptions.map((item) => (
            <label key={item.id} className="rounded-2xl bg-card px-4 py-4 ring-1 ring-line">
              <input
                type="radio"
                className="mr-3"
                checked={optionId === item.id}
                onChange={() => setOptionId(item.id)}
              />
              {item.name} · {formatMoney(item.priceAmount, item.currency)}{" "}
              {item.priceBasis === "PER_ROOM" ? "per room" : "per person"}
            </label>
          ))}
        </div>
      ) : null}

      {step === 4 ? (
        extras.length ? (
          <div className="grid gap-3">
            {extras.map((extra) => (
              <label key={extra.id} className="rounded-2xl bg-warm px-4 py-4">
                <input
                  type="checkbox"
                  className="mr-3"
                  checked={extraIds.includes(extra.id)}
                  onChange={(event) => {
                    setExtraIds((current) =>
                      event.target.checked
                        ? [...current, extra.id]
                        : current.filter((id) => id !== extra.id),
                    );
                  }}
                />
                {extra.name} · {formatMoney(extra.priceAmount, extra.currency)}
                {extra.perPerson ? " / person" : ""}
              </label>
            ))}
          </div>
        ) : (
          <p className="text-muted">No extras for this retreat.</p>
        )
      ) : null}

      {step === 5 && quote ? (
        <div className="space-y-2 rounded-3xl bg-peach p-6">
          <h2 className="font-display text-2xl text-fuchsia">Summary</h2>
          <p>Package: {formatMoney(quote.packageAmount)}</p>
          <p>Extras: {formatMoney(quote.extrasAmount)}</p>
          <p className="font-semibold">Total: {formatMoney(quote.total)}</p>
          <p>20% to Tamraght Retreats (hold after verification): {formatMoney(quote.platform)}</p>
          <p>80% to the organizer (due {windowDays} days before start, or immediately if within {windowDays} days): {formatMoney(quote.organizer)}</p>
          <p className="text-sm">{guestPaymentTimingCopy(windowDays)}</p>
        </div>
      ) : null}

      {step === 6 ? (
        <div className="grid gap-4">
          <Field label="Your name" name="leadName" defaultValue={defaultName} required />
          <Field label="Email" name="leadEmail" type="email" defaultValue={defaultEmail} required />
          <Field label="Phone" name="leadPhone" />
          {guestCount > 1
            ? Array.from({ length: guestCount - 1 }, (_, index) => (
                <Field
                  key={index}
                  label={`Guest ${index + 2} name`}
                  name={`guestName_${index + 2}`}
                  required
                />
              ))
            : null}
          <TextAreaField label="Message" name="requestMessage" />
          <label className="flex gap-2 text-sm">
            <input type="checkbox" name="terms" required />
            I accept the booking terms. Availability is confirmed separately
            {bookingMode === "INSTANT" ? " only if spots remain" : ""} and payment is never confirmed by email or a receipt.
          </label>
          {signedIn ? null : (
            <p className="text-sm">
              <Link href={`/sign-in?next=/retreats/${slug}/book`} className="text-fuchsia underline">
                Sign in
              </Link>{" "}
              to submit this request. Creating an account is required so guest, organizer and admin see the same booking.
            </p>
          )}
          {recorded ? (
            <p className="text-sm">
              {recorded} recorded. This is not a confirmed payment.
              {bookingHref ? (
                <>
                  {" "}
                  <Link href={bookingHref} className="text-fuchsia underline">
                    Open booking
                  </Link>
                </>
              ) : null}
            </p>
          ) : null}
          <ContactToBook
            email={officialEmail}
            title={title}
            url={retreatPublicUrl(slug)}
            dates={datesLabel}
            guests={guestCount}
            room={option?.name}
            windowDays={windowDays}
            compact
          />
        </div>
      ) : null}

      {error ? <p className="text-sm text-error">{error}</p> : null}

      <div className="flex flex-wrap gap-3">
        {step > 1 ? (
          <Button type="button" variant="ghost" onClick={() => setStep((value) => value - 1)}>
            Back
          </Button>
        ) : null}
        {step < 6 ? (
          <Button type="button" onClick={next}>
            Continue
          </Button>
        ) : (
          <Button type="submit" disabled={pending || !signedIn}>
            {pending ? "Working…" : bookingMode === "INSTANT" ? "Submit booking" : "Submit request"}
          </Button>
        )}
      </div>
    </form>
  );
}
