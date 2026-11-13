"use client";

import { useState, useTransition } from "react";
import { toggleFavorite } from "@/actions/bookings";
import { Link } from "@/i18n/navigation";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/utils";

const heartButtonClass =
  "absolute right-3 top-3 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full bg-card/95 text-fuchsia shadow-sm ring-1 ring-line transition hover:bg-peach-light";

export function FavoriteHeart({
  retreatId,
  saved,
}: {
  retreatId: string;
  signedIn?: boolean;
  saved: boolean;
}) {
  const { data: session } = authClient.useSession();
  const [isSaved, setIsSaved] = useState(saved);
  const [pending, startTransition] = useTransition();

  if (!session) {
    return (
      <Link href="/sign-in?next=/" className={heartButtonClass} aria-label="Save retreat">
        <HeartIcon filled={false} />
      </Link>
    );
  }

  return (
    <button
      type="button"
      className={cn(heartButtonClass, pending && "opacity-70")}
      disabled={pending}
      aria-pressed={isSaved}
      aria-label={isSaved ? "Remove from favorites" : "Save to favorites"}
      onClick={() => {
        startTransition(async () => {
          const result = await toggleFavorite(retreatId);
          if (result && "error" in result && result.error) return;
          setIsSaved((value) => !value);
        });
      }}
    >
      <HeartIcon filled={isSaved} />
    </button>
  );
}

function HeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
      <path
        d="M12 20.3s-6.7-4.2-9.1-8.1C1.2 9.4 2.1 6 5.2 5.1c1.8-.5 3.6.2 4.6 1.6 1-1.4 2.8-2.1 4.6-1.6 3.1.9 4 4.3 2.3 7.1-2.4 3.9-9.1 8.1-9.1 8.1Z"
        fill={filled ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}
