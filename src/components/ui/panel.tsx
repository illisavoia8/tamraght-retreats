import { cn } from "@/lib/utils";

export function Panel({
  title,
  children,
  tone = "card",
  className,
}: {
  title?: string;
  children: React.ReactNode;
  tone?: "card" | "lilac" | "aqua";
  className?: string;
}) {
  return (
    <section
      className={cn(
        "rounded-3xl p-6",
        tone === "lilac" && "bg-peach text-ink",
        tone === "aqua" && "bg-warm text-ink ring-1 ring-line",
        tone === "card" && "border border-line bg-card text-ink",
        className,
      )}
    >
      {title ? <h2 className="font-display text-2xl text-fuchsia">{title}</h2> : null}
      <div className={cn(title && "mt-3")}>{children}</div>
    </section>
  );
}

export function StatusBadge({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex rounded-full bg-orange px-3 py-1 text-xs font-semibold uppercase tracking-wide text-ink">
      {children}
    </span>
  );
}
