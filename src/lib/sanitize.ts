export function sanitizeText(value: string, max = 8000) {
  return value.replace(/<[^>]*>/g, "").replace(/\0/g, "").trim().slice(0, max);
}

export function sanitizeOptional(value: unknown, max = 8000) {
  if (typeof value !== "string") {
    return null;
  }
  const cleaned = sanitizeText(value, max);
  return cleaned.length ? cleaned : null;
}

export function slugify(value: string) {
  const base = value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 72);
  return base || "retreat";
}

export function parseStringArray(value: unknown) {
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeText(String(item), 80)).filter(Boolean);
  }
  if (typeof value === "string") {
    return value
      .split(",")
      .map((item) => sanitizeText(item, 80))
      .filter(Boolean);
  }
  return [];
}
