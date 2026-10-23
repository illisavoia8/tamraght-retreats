"use client";

import { useState } from "react";
import { bookingMailtoHref } from "@/lib/email/booking-contact";
import { GUEST_CONTACT_TO_BOOK_COPY, guestPaymentTimingCopy } from "@/lib/payments/copy";
import { cn } from "@/lib/utils";

const buttonClass =
  "inline-flex min-h-12 items-center justify-center rounded-full bg-fuchsia-deep px-6 text-sm font-extrabold tracking-wide text-white transition-colors hover:bg-fuchsia";

export function ContactToBook({
  email,
  title,
  url,
  dates,
  guests,
  room,
  compact = false,
  windowDays = 30,
}: {
  email: string | null;
  title: string;
  url?: string;
  dates?: string;
  guests?: string | number;
  room?: string;
  compact?: boolean;
  windowDays?: number;
}) {
  const [copied, setCopied] = useState(false);

  async function copyAddress() {
    if (!email) return;
    await navigator.clipboard.writeText(email);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className={cn("space-y-2", compact ? "text-sm" : "text-sm")}>
      {email ? (
        <a
          className={buttonClass}
          href={bookingMailtoHref({ email, title, url, dates, guests, room })}
        >
          Contact us to book
        </a>
      ) : (
        <p className="text-muted">Contact us to book. The official booking email is not configured yet.</p>
      )}
      {email ? (
        <p className="text-muted">
          {email}{" "}
          <button type="button" className="underline text-fuchsia" onClick={copyAddress}>
            {copied ? "Copied" : "Copy email"}
          </button>
        </p>
      ) : null}
      {compact ? null : (
        <>
          <p>{GUEST_CONTACT_TO_BOOK_COPY}</p>
          <p>{guestPaymentTimingCopy(windowDays)}</p>
        </>
      )}
    </div>
  );
}
