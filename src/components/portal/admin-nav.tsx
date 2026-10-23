import { PortalNav } from "@/components/portal/nav";

export function AdminNav({ current }: { current: string }) {
  const items = [
    { href: "/admin", label: "Dashboard" },
    { href: "/admin/organizers", label: "Organizers" },
    { href: "/admin/retreats", label: "Retreats" },
    { href: "/admin/bookings", label: "Bookings" },
    { href: "/admin/finance", label: "Finance" },
    { href: "/admin/reviews", label: "Reviews" },
    { href: "/admin/audit", label: "Audit" },
  ];
  return <PortalNav items={items.map((item) => ({ ...item, current: item.href === current }))} />;
}
