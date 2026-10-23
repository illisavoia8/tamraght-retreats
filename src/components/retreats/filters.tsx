"use client";

import { useRouter } from "@/i18n/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { CatalogueFilters } from "@/lib/catalogue";

const levels = [
  { value: "ALL_LEVELS", label: "All levels" },
  { value: "BEGINNER", label: "Beginner" },
  { value: "INTERMEDIATE", label: "Intermediate" },
  { value: "ADVANCED", label: "Advanced" },
];
const languages = ["English", "French", "Italian", "Arabic", "Spanish"];
const rooms = [
  { value: "PRIVATE", label: "Private" },
  { value: "SHARED", label: "Shared" },
  { value: "MIXED", label: "Private or shared" },
];
const meals = [
  { value: "FULL_BOARD", label: "Full board" },
  { value: "HALF_BOARD", label: "Half board" },
  { value: "BREAKFAST", label: "Breakfast" },
  { value: "NONE", label: "Not included" },
];
const cancellations = [
  { value: "FLEXIBLE", label: "Flexible" },
  { value: "MODERATE", label: "Moderate" },
  { value: "STRICT", label: "Limited" },
  { value: "CUSTOM", label: "Custom" },
];

const inputClass =
  "min-h-11 w-full rounded-2xl border border-line bg-cream px-3 text-sm outline-none focus:border-orange";

export function FilterForm({
  filters,
  categories,
  variant,
}: {
  filters: CatalogueFilters;
  categories: Array<{ slug: string; name: string }>;
  variant: "sidebar" | "panel";
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  function apply(form: HTMLFormElement) {
    const data = new FormData(form);
    const params = new URLSearchParams();
    for (const [key, value] of data.entries()) {
      if (String(value)) params.set(key, String(value));
    }
    router.push(`/retreats${params.toString() ? `?${params}` : ""}`);
    setOpen(false);
  }

  const fields = (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        apply(event.currentTarget);
      }}
    >
      <Select name="category" label="Category" defaultValue={filters.category}>
        <option value="">Any</option>
        {categories.map((category) => (
          <option key={category.slug} value={category.slug}>
            {category.name}
          </option>
        ))}
      </Select>
      <label className="block space-y-1 text-sm">
        <span>Dates</span>
        <div className="grid grid-cols-2 gap-2">
          <input className={inputClass} type="date" name="start" defaultValue={filters.start} />
          <input className={inputClass} type="date" name="end" defaultValue={filters.end} />
        </div>
      </label>
      <label className="block space-y-1 text-sm">
        <span>Price (EUR, per person)</span>
        <div className="grid grid-cols-2 gap-2">
          <input className={inputClass} type="number" name="priceMin" placeholder="Min" defaultValue={filters.priceMin} />
          <input className={inputClass} type="number" name="priceMax" placeholder="Max" defaultValue={filters.priceMax} />
        </div>
      </label>
      <label className="block space-y-1 text-sm">
        <span>Duration (days)</span>
        <div className="grid grid-cols-2 gap-2">
          <input className={inputClass} type="number" name="durationMin" placeholder="Min" defaultValue={filters.durationMin} />
          <input className={inputClass} type="number" name="durationMax" placeholder="Max" defaultValue={filters.durationMax} />
        </div>
      </label>
      <Select name="level" label="Level" defaultValue={filters.level}>
        <option value="">Any</option>
        {levels.map((item) => (
          <option key={item.value} value={item.value}>
            {item.label}
          </option>
        ))}
      </Select>
      <Select name="language" label="Language" defaultValue={filters.language}>
        <option value="">Any</option>
        {languages.map((item) => (
          <option key={item} value={item}>
            {item}
          </option>
        ))}
      </Select>
      <Select name="room" label="Room" defaultValue={filters.room}>
        <option value="">Any</option>
        {rooms.map((item) => (
          <option key={item.value} value={item.value}>
            {item.label}
          </option>
        ))}
      </Select>
      <Select name="meals" label="Meals" defaultValue={filters.meals}>
        <option value="">Any</option>
        {meals.map((item) => (
          <option key={item.value} value={item.value}>
            {item.label}
          </option>
        ))}
      </Select>
      <Select name="transfer" label="Airport transfer" defaultValue={filters.transfer}>
        <option value="">Any</option>
        <option value="yes">Included</option>
        <option value="no">Not included</option>
      </Select>
      <Select name="cancellation" label="Cancellation" defaultValue={filters.cancellation}>
        <option value="">Any</option>
        {cancellations.map((item) => (
          <option key={item.value} value={item.value}>
            {item.label}
          </option>
        ))}
      </Select>
      <input type="hidden" name="sort" value={filters.sort || ""} />
      <div className="flex gap-2">
        <Button type="submit" className="flex-1">
          Apply
        </Button>
        <Button type="button" variant="ghost" className="flex-1" onClick={() => router.push("/retreats")}>
          Reset
        </Button>
      </div>
    </form>
  );

  if (variant === "sidebar") {
    return <aside className="hidden lg:block">{fields}</aside>;
  }

  return (
    <div className="lg:hidden">
      <Button type="button" variant="ghost" className="w-full" onClick={() => setOpen(true)}>
        Filters
      </Button>
      {open ? (
        <div className="fixed inset-0 z-50 bg-ink/40">
          <div className="absolute inset-x-0 bottom-0 max-h-[92vh] overflow-y-auto rounded-t-[1.6rem] bg-paper p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-2xl">Filters</h2>
              <button type="button" onClick={() => setOpen(false)} className="text-sm text-muted">
                Close
              </button>
            </div>
            {fields}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Select({
  name,
  label,
  defaultValue,
  children,
}: {
  name: string;
  label: string;
  defaultValue?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1 text-sm">
      <span>{label}</span>
      <select name={name} defaultValue={defaultValue || ""} className={inputClass}>
        {children}
      </select>
    </label>
  );
}
