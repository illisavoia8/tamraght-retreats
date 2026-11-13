"use client";

import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";

type Category = { slug: string; name: string };

export function SearchPanel({
  categories = [],
  variant = "hero",
}: {
  categories?: Category[];
  variant?: "hero" | "page";
}) {
  const router = useRouter();

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const params = new URLSearchParams();
    for (const key of ["type", "destination", "start", "end", "guests"] as const) {
      const value = String(data.get(key) || "");
      if (value && !(key === "guests" && value === "1")) {
        params.set(key, value);
      }
    }
    router.push(`/retreats${params.toString() ? `?${params}` : ""}`);
  }

  return (
    <form
      onSubmit={onSubmit}
      className={
        variant === "hero"
          ? "grid gap-3 rounded-[1.6rem] bg-paper p-3 shadow-[0_20px_50px_-28px_rgba(53,40,32,0.45)] md:grid-cols-[1.1fr_1fr_1fr_6rem_auto] md:p-2"
          : "grid gap-3 rounded-[1.6rem] border border-line bg-paper p-3 md:grid-cols-[1.1fr_1fr_1fr_6rem_auto]"
      }
    >
      <Field label="Category">
        <select name="type" className="bg-transparent text-sm outline-none">
          <option value="">All categories</option>
          {categories.map((category) => (
            <option key={category.slug} value={category.slug}>
              {category.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Destination">
        <input name="destination" placeholder="Tamraght" className="bg-transparent text-sm outline-none" />
      </Field>
      <Field label="From">
        <input type="date" name="start" className="bg-transparent text-sm outline-none" />
      </Field>
      <Field label="To">
        <input type="date" name="end" className="bg-transparent text-sm outline-none" />
      </Field>
      <Field label="Guests">
        <input
          type="number"
          name="guests"
          min={1}
          max={20}
          defaultValue={1}
          className="bg-transparent text-sm outline-none"
        />
      </Field>
      <Button type="submit" className="w-full md:min-w-32">
        Search
      </Button>
    </form>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1 rounded-2xl px-4 py-3">
      <span className="text-[0.7rem] uppercase tracking-[0.14em] text-muted">{label}</span>
      {children}
    </label>
  );
}
