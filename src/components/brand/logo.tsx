import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

type Size = "header" | "footer" | "hero";

const sizes: Record<Size, { className: string; width: number; height: number }> = {
  header: { className: "h-11 w-auto sm:h-12", width: 220, height: 70 },
  footer: { className: "h-16 w-auto", width: 280, height: 90 },
  hero: { className: "h-20 w-auto sm:h-24", width: 360, height: 115 },
};

const CACHE = "v=20261023-sun";

export function Logo({
  className,
  size = "header",
  inverted = false,
}: {
  className?: string;
  size?: Size;
  inverted?: boolean;
}) {
  const frame = sizes[size];

  return (
    <Link href="/" className={cn("inline-flex shrink-0", className)}>
      <Image
        src={inverted ? `/brand/logo-on-vivid.png?${CACHE}` : `/brand/logo.png?${CACHE}`}
        alt="Tamraght Retreats"
        width={frame.width}
        height={frame.height}
        className={cn("object-contain", frame.className)}
        priority={size === "header"}
      />
    </Link>
  );
}
