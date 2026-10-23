import { cn } from "@/lib/utils";
import { Link } from "@/i18n/navigation";

type Variant = "primary" | "secondary" | "ghost" | "inverse" | "accent";

const styles: Record<Variant, string> = {
  primary:
    "bg-fuchsia-deep text-white hover:bg-fuchsia focus-visible:outline-fuchsia-deep",
  secondary:
    "bg-peach text-ink hover:bg-peach-light focus-visible:outline-fuchsia-deep",
  ghost:
    "border border-line bg-card text-ink hover:bg-peach-light focus-visible:outline-fuchsia-deep",
  inverse:
    "bg-card text-fuchsia hover:bg-peach-light focus-visible:outline-card",
  accent:
    "bg-orange text-ink hover:bg-peach focus-visible:outline-orange",
};

const base =
  "inline-flex min-h-12 items-center justify-center rounded-full px-6 text-sm font-extrabold tracking-wide transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-60";

export function Button({
  children,
  className,
  variant = "primary",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button className={cn(base, styles[variant], className)} {...props}>
      {children}
    </button>
  );
}

export function ButtonLink({
  href,
  children,
  className,
  variant = "primary",
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
  variant?: Variant;
}) {
  return (
    <Link href={href} className={cn(base, styles[variant], className)}>
      {children}
    </Link>
  );
}
