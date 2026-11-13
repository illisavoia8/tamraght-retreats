import { PortalNav } from "@/components/portal/nav";
import { paymentsVisibleToUsers } from "@/lib/mvp";

export function HostNav({ current }: { current: string }) {
  const items = [
    { href: "/host", label: "Overview" },
    { href: "/host/retreats", label: "Listings" },
    { href: "/host/requests", label: "Requests" },
    { href: "/host/calendar", label: "Calendar" },
    { href: "/host/profile", label: "Profile" },
  ];
  if (paymentsVisibleToUsers()) {
    items.push(
      { href: "/host/bookings", label: "Bookings" },
      { href: "/host/finance", label: "Finance" },
    );
  }
  return <PortalNav items={items.map((item) => ({ ...item, current: item.href === current }))} />;
}
