import Image from "next/image";
import { publicImageSrc } from "@/lib/uploads";
import { cn } from "@/lib/utils";

export function Photo({
  src,
  alt,
  className,
  priority,
  sizes = "(min-width: 1024px) 50vw, 100vw",
}: {
  src?: string | null;
  alt: string;
  className?: string;
  priority?: boolean;
  sizes?: string;
}) {
  if (!src) {
    return <div className={cn("bg-peach", className)} aria-hidden />;
  }
  const url = publicImageSrc(src);
  const remote = url.startsWith("http");
  return (
    <Image
      src={url}
      alt={alt}
      fill
      priority={priority}
      sizes={sizes}
      unoptimized={remote}
      className={cn("object-cover", className)}
    />
  );
}
