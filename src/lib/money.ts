/** Integer minor-unit arithmetic. Never use floats for persisted money. */

export type Cents = number;

export function asCents(value: unknown): Cents {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.trunc(n);
}

export function roundPercentOf(baseCents: Cents, percent: number): Cents {
  if (!Number.isFinite(percent) || !Number.isFinite(baseCents)) return 0;
  return Math.round((asCents(baseCents) * percent) / 100);
}

export function parsePercent(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n) || n < 0 || n > 100) return null;
  return n;
}

export function addCents(...parts: Cents[]): Cents {
  return parts.reduce((sum, part) => sum + asCents(part), 0);
}

export function clampNonNegative(value: Cents): Cents {
  return Math.max(0, asCents(value));
}

/** 20% first, then remainder, so platform + organizer always equals total. */
export function splitTwoShare(
  totalCents: Cents,
  platformPercent = 20,
): { platformAmount: Cents; organizerAmount: Cents; ratePercent: number } {
  const total = clampNonNegative(totalCents);
  const rate = Number.isFinite(platformPercent) ? platformPercent : 20;
  const platformAmount = roundPercentOf(total, rate);
  const organizerAmount = total - platformAmount;
  return { platformAmount, organizerAmount, ratePercent: rate };
}
