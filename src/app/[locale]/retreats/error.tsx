"use client";

import { Container } from "@/components/ui/container";
import { Button } from "@/components/ui/button";

export default function RetreatsError({ reset }: { reset: () => void }) {
  return (
    <Container className="py-16">
      <h1 className="font-display text-3xl text-fuchsia">Catalogue unavailable</h1>
      <p className="mt-3 max-w-lg text-muted">
        The retreat catalogue could not be loaded. This is a private preview — try again, or check
        that the local database is running.
      </p>
      <div className="mt-6">
        <Button type="button" onClick={reset}>
          Retry
        </Button>
      </div>
    </Container>
  );
}
