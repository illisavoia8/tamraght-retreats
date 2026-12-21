/**
 * Private MVP switches. Flip these (and env) when opening the public site.
 *
 * Public launch checklist:
 * - publicLaunch: true
 * - noindex: false
 * - remove PREVIEW_PASSWORD from the host environment
 * - footer drops "Private preview · noindex · test data only"
 * - robots.ts allows crawlers; sitemap.ts lists live retreats
 * - LEGAL_ENTITY_NAME set; RESEND_API_KEY set
 */
export const MVP = {
  publicLaunch: false,
  paymentsVisibleToUsers: false,
  noindex: true,
  requestPrefix: "RQ",
} as const;

export function paymentsVisibleToUsers() {
  return MVP.paymentsVisibleToUsers;
}

export function indexingEnabled() {
  return MVP.publicLaunch && !MVP.noindex;
}
