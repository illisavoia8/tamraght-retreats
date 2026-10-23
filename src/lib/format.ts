import { formatMoney } from "@/lib/utils";

export function formatDateRange(start: Date, end: Date) {
  const from = new Date(start);
  const to = new Date(end);
  const sameMonth =
    from.getUTCFullYear() === to.getUTCFullYear() && from.getUTCMonth() === to.getUTCMonth();
  const startLabel = from.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
  const endLabel = to.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
  if (sameMonth) {
    return `${from.getUTCDate()}–${endLabel}`;
  }
  return `${startLabel} – ${endLabel}`;
}

export function durationLabel(days: number, nights: number) {
  return `${days} days / ${nights} nights`;
}

export function lowestPrice(editions: Array<{
  pricingOptions: Array<{ priceAmount: number; currency: string; priceBasis?: string; occupancy?: number }>;
}>) {
  const options = editions.flatMap((edition) => edition.pricingOptions);
  if (!options.length) return null;
  const cheapest = options.reduce((min, option) =>
    option.priceAmount < min.priceAmount ? option : min,
  );
  return {
    amount: cheapest.priceAmount,
    currency: cheapest.currency,
    basis: cheapest.priceBasis ?? "PER_PERSON",
    occupancy: cheapest.occupancy ?? 1,
    label: `${formatMoney(cheapest.priceAmount, cheapest.currency)} ${
      (cheapest.priceBasis ?? "PER_PERSON") === "PER_ROOM" ? "per room" : "per person"
    }`,
  };
}

export function mealLabel(plan: string) {
  switch (plan) {
    case "FULL_BOARD":
      return "Full board";
    case "HALF_BOARD":
      return "Half board";
    case "BREAKFAST":
      return "Breakfast included";
    default:
      return "Meals not included";
  }
}

export function roomLabel(style: string) {
  switch (style) {
    case "PRIVATE":
      return "Private room";
    case "SHARED":
      return "Shared room";
    default:
      return "Private or shared";
  }
}

export function levelLabel(level: string) {
  switch (level) {
    case "BEGINNER":
      return "Beginner";
    case "INTERMEDIATE":
      return "Intermediate";
    case "ADVANCED":
      return "Advanced";
    default:
      return "All levels";
  }
}

export function cancellationLabel(type: string) {
  switch (type) {
    case "MODERATE":
      return "Moderate cancellation";
    case "STRICT":
      return "Limited cancellation";
    case "CUSTOM":
      return "Custom cancellation";
    default:
      return "Flexible cancellation";
  }
}
