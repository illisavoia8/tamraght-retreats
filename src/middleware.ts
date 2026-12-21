import createIntlMiddleware from "next-intl/middleware";
import { NextRequest, NextResponse } from "next/server";
import { routing } from "@/i18n/routing";
import { indexingEnabled } from "@/lib/mvp";
import { PREVIEW_COOKIE, isValidPreviewCookie, previewGateEnabled } from "@/lib/preview-gate";

const intlMiddleware = createIntlMiddleware(routing);

const PROTECTED_PREFIXES = ["/account", "/host", "/admin"];
const PREVIEW_UNLOCK = "/preview-access";

function stripLocale(pathname: string) {
  const match = pathname.match(/^\/(en|fr|it)(?=\/|$)/);
  if (!match) {
    return pathname;
  }
  const stripped = pathname.slice(match[0].length);
  return stripped.length ? stripped : "/";
}

function withSecurityHeaders(response: NextResponse) {
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  if (!indexingEnabled()) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  }
  return response;
}

export default async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const path = stripLocale(pathname);

  if (previewGateEnabled() && path !== PREVIEW_UNLOCK) {
    const unlocked = await isValidPreviewCookie(request.cookies.get(PREVIEW_COOKIE)?.value);
    if (!unlocked) {
      const unlock = new URL(PREVIEW_UNLOCK, request.url);
      if (path !== "/" && !path.startsWith("/preview-access")) {
        unlock.searchParams.set("next", path);
      }
      return withSecurityHeaders(NextResponse.redirect(unlock));
    }
  }

  if (pathname.startsWith("/api") || pathname.startsWith("/trpc")) {
    return withSecurityHeaders(NextResponse.next());
  }

  const needsAuth = PROTECTED_PREFIXES.some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`),
  );

  const response = intlMiddleware(request);

  if (needsAuth) {
    const sessionCookie =
      request.cookies.get("better-auth.session_token") ??
      request.cookies.get("__Secure-better-auth.session_token");

    if (!sessionCookie) {
      const signIn = new URL("/sign-in", request.url);
      signIn.searchParams.set("next", path);
      return withSecurityHeaders(NextResponse.redirect(signIn));
    }
  }

  return withSecurityHeaders(response);
}

export const config = {
  matcher: ["/((?!_next|_vercel|.*\\..*).*)"],
};
