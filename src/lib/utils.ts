export function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export function formatMoney(amountCents: number, currency = "EUR") {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
  }).format(amountCents / 100);
}

export function calculateCommission(grossCents: number, ratePercent: number) {
  const commissionAmount = Math.round((grossCents * ratePercent) / 100);
  return {
    commissionAmount,
    organizerAmount: grossCents - commissionAmount,
  };
}
