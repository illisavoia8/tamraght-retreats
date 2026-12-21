"use server";

import { cookies } from "next/headers";
import { PREVIEW_COOKIE, previewGateEnabled, previewPassword, previewToken } from "@/lib/preview-gate";

export async function unlockPreviewAction(formData: FormData) {
  if (!previewGateEnabled()) {
    return { ok: true as const, next: "/" };
  }
  const password = String(formData.get("password") || "");
  if (!password || password !== previewPassword()) {
    return { error: "That access code is not valid." };
  }
  const token = await previewToken(password);
  const jar = await cookies();
  jar.set(PREVIEW_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  const next = String(formData.get("next") || "/");
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/";
  return { ok: true as const, next: safeNext };
}
