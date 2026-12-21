"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { unlockPreviewAction } from "@/actions/preview";

export function PreviewUnlockForm({ next }: { next: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  return (
    <form
      className="space-y-4"
      onSubmit={async (event) => {
        event.preventDefault();
        setError(null);
        setPending(true);
        const result = await unlockPreviewAction(new FormData(event.currentTarget));
        setPending(false);
        if ("error" in result && result.error) {
          setError(result.error);
          return;
        }
        if ("next" in result) window.location.assign(result.next);
      }}
    >
      <input type="hidden" name="next" value={next} />
      <label className="block space-y-1.5">
        <span className="text-sm text-fuchsia">Access code</span>
        <input
          name="password"
          type="password"
          required
          autoComplete="current-password"
          className="min-h-12 w-full rounded-2xl border border-line bg-card px-4 text-sm"
        />
      </label>
      {error ? <p className="text-sm text-terracotta">{error}</p> : null}
      <Button type="submit" className="w-full" disabled={pending}>
        Continue
      </Button>
    </form>
  );
}
