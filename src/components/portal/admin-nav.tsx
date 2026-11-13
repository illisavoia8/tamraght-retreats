import { PortalNav } from "@/components/portal/nav";
import { paymentsVisibleToUsers } from "@/lib/mvp";

export function AdminNav({ current }: { current: string }) {
  const items = [
    { href: "/admin", label: "Dashboard" },
    { href: "/admin/organizers", label: "Organizers" },
    { href: "/admin/retreats", label: "Retreats" },
    { href: "/admin/requests", label: "Requests" },
    { href: "/admin/users", label: "Users" },
    { href: "/admin/audit", label: "Audit" },
  ];
  if (paymentsVisibleToUsers()) {
    items.splice(
      4,
      0,
      { href: "/admin/bookings", label: "Bookings" },
      { href: "/admin/finance", label: "Finance" },
    );
  }
  return <PortalNav items={items.map((item) => ({ ...item, current: item.href === current }))} />;
}
