import { env } from "@/lib/env";

export function getOfficialBookingEmail(): string | null {
  const configured = env.bookingContactEmail;
  if (!configured) return null;
  if (!configured.includes("@")) return null;
  return configured;
}

export function bookingMailtoHref(input: {
  email: string;
  title: string;
  url?: string;
  dates?: string;
  guests?: string | number;
  room?: string;
}) {
  const subject = `Booking enquiry: ${input.title}`;
  const lines = [
    "Hello Tamraght Retreats,",
    "",
    "I would like to check availability and book.",
    `Retreat: ${input.title}`,
    input.url ? `Link: ${input.url}` : "",
    input.dates ? `Dates: ${input.dates}` : "",
    input.guests !== undefined && input.guests !== "" ? `Guests: ${input.guests}` : "",
    input.room ? `Selected room: ${input.room}` : "",
    "",
    "Please confirm availability before any payment is requested.",
  ].filter((line) => line !== "");
  return `mailto:${input.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join("\n"))}`;
}

export function retreatPublicUrl(slug: string) {
  return `${env.siteUrl.replace(/\/$/, "")}/retreats/${slug}`;
}
