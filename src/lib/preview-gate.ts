export const PREVIEW_COOKIE = "tr_preview";

export function previewPassword() {
  return process.env.PREVIEW_PASSWORD?.trim() || "";
}

export function previewGateEnabled() {
  return Boolean(previewPassword());
}

export async function previewToken(password: string) {
  const data = new TextEncoder().encode(`tamraght-preview:${password}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export async function isValidPreviewCookie(value: string | undefined) {
  const password = previewPassword();
  if (!password || !value) return false;
  const expected = await previewToken(password);
  if (expected.length !== value.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i += 1) {
    diff |= expected.charCodeAt(i) ^ value.charCodeAt(i);
  }
  return diff === 0;
}
