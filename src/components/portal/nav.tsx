import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

export function PortalNav({
  items,
}: {
  items: Array<{ href: string; label: string; current?: boolean }>;
}) {
  return (
    <nav className="mb-8 flex flex-wrap gap-2">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className={cn(
            "rounded-full px-4 py-2 text-sm",
            item.current ? "bg-fuchsia-deep text-white" : "bg-peach text-ink hover:bg-peach-light",
          )}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
