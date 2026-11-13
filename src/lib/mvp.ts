/**
 * Private MVP switches. Payment and public-launch code stays in the tree
 * but must not appear in guest or organizer UI.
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
