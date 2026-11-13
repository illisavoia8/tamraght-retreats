"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, TextAreaField } from "@/components/ui/field";
import { submitRetreatRequestAction } from "@/actions/requests";
import { ANIMAL_WELFARE_STATEMENTS } from "@/lib/animal-welfare";
import { formatDateRange } from "@/lib/format";
import { Link } from "@/i18n/navigation";

type Edition = {
  id: string;
  startDate: string;
  endDate: string;
  remainingSpots: number;
  days: number;
};

export function RequestForm({
  retreatId,
  slug,
  signedIn,
  defaultName,
  defaultEmail,
  editions,
}: {
  retreatId: string;
  slug: string;
  signedIn: boolean;
  defaultName: string;
  defaultEmail: string;
  editions: Edition[];
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!signedIn) {
      window.location.assign(`/sign-in?next=/retreats/${slug}/request`);
      return;
    }
    setPending(true);
    const result = await submitRetreatRequestAction(new FormData(event.currentTarget));
    setPending(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    window.location.assign(`/retreats/${slug}/request/confirmation?ref=${result.ref}&id=${result.id}`);
  }

  if (!editions.length) {
    return (
      <p className="rounded-3xl bg-warm p-6 text-muted">
        No available dates can be requested right now. Expired and unavailable dates are hidden.
      </p>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-3xl bg-card p-6 ring-1 ring-line">
      <input type="hidden" name="retreatId" value={retreatId} />
      <label className="block space-y-1.5">
        <span className="text-sm text-fuchsia">Available date</span>
        <select
          name="editionId"
          required
          className="min-h-12 w-full rounded-2xl border border-line bg-card px-4 text-sm"
        >
          {editions.map((edition) => (
            <option key={edition.id} value={edition.id}>
              {formatDateRange(new Date(edition.startDate), new Date(edition.endDate))} ·{" "}
              {edition.days} days · {edition.remainingSpots} places
            </option>
          ))}
        </select>
      </label>
      <Field label="Participants" name="guests" type="number" min={1} max={30} defaultValue={1} required />
      <Field label="Full name" name="name" defaultValue={defaultName} required />
      <Field label="Email" name="email" type="email" defaultValue={defaultEmail} required />
      <Field label="Country" name="country" required />
      <Field label="WhatsApp" name="whatsapp" required hint="Include country code" />
      <TextAreaField label="Notes" name="notes" />
      <label className="flex gap-3 text-sm">
        <input type="checkbox" name="terms" required />
        I accept the request terms. This is not a booking and not a payment. Email is not confirmation.
      </label>
      <fieldset className="space-y-2 rounded-2xl bg-peach p-4 text-sm">
        <legend className="font-semibold text-fuchsia">Animal-welfare terms</legend>
        <ul className="list-disc space-y-1 pl-5 text-muted">
          {ANIMAL_WELFARE_STATEMENTS.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <label className="flex gap-3">
          <input type="checkbox" name="animalWelfare" required />
          I accept these animal-welfare terms for this request.
        </label>
      </fieldset>
      {error ? <p className="text-sm text-terracotta">{error}</p> : null}
      {signedIn ? (
        <Button type="submit" disabled={pending} className="w-full">
          {pending ? "Sending…" : "Send request"}
        </Button>
      ) : (
        <p className="text-sm">
          <Link href={`/sign-in?next=/retreats/${slug}/request`} className="text-fuchsia underline">
            Sign in
          </Link>{" "}
          or{" "}
          <Link href={`/sign-up?next=/retreats/${slug}/request`} className="text-fuchsia underline">
            create an account
          </Link>{" "}
          to send a request.
        </p>
      )}
    </form>
  );
}
