"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { CatalogueFilters } from "@/lib/catalogue";
import { CATALOGUE_LANGUAGES } from "@/lib/languages";

const inputClass =
  "min-h-11 w-full rounded-2xl border border-line bg-cream px-3 text-sm outline-none focus:border-orange";

function monthOptions() {
  const start = new Date();
  start.setUTCDate(1);
  return Array.from({ length: 18 }).map((_, index) => {
    const date = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + index, 1));
    const value = date.toISOString().slice(0, 7);
    const label = date.toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
    return { value, label };
  });
}

export function FilterForm({
  filters,
  categories,
  destinations = [],
  variant,
}: {
  filters: CatalogueFilters;
  categories: Array<{ slug: string; name: string }>;
  destinations?: string[];
  variant: "sidebar" | "panel";
}) {
  const [open, setOpen] = useState(false);

  function apply(form: HTMLFormElement) {
    const data = new FormData(form);
    const params = new URLSearchParams();
    for (const [key, value] of data.entries()) {
      if (String(value)) params.set(key, String(value));
    }
    window.location.assign(`/retreats${params.toString() ? `?${params}` : ""}`);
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
      <Select name="type" label="Type" defaultValue={filters.type || filters.category}>
        <option value="">All types</option>
        {categories.map((category) => (
          <option key={category.slug} value={category.slug}>
            {category.name}
          </option>
        ))}
      </Select>
      <Select name="destination" label="Destination" defaultValue={filters.destination}>
        <option value="">All destinations</option>
        {destinations.map((destination) => (
          <option key={destination} value={destination}>
            {destination}
          </option>
        ))}
      </Select>
      <label className="block space-y-1 text-sm">
        <span>Guests</span>
        <input
          className={inputClass}
          type="number"
          name="guests"
          min={1}
          max={20}
          defaultValue={filters.guests || "1"}
        />
      </label>
      <Select name="month" label="Month" defaultValue={filters.month}>
        <option value="">Any month</option>
        {monthOptions().map((item) => (
          <option key={item.value} value={item.value}>
            {item.label}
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
        <span>Duration (days)</span>
        <div className="grid grid-cols-2 gap-2">
          <input
            className={inputClass}
            type="number"
            name="durationMin"
            min={1}
            placeholder="Min"
            defaultValue={filters.durationMin}
          />
          <input
            className={inputClass}
            type="number"
            name="durationMax"
            min={1}
            placeholder="Max"
            defaultValue={filters.durationMax}
          />
        </div>
      </label>
      <label className="block space-y-1 text-sm">
        <span>Price (EUR, per person)</span>
        <div className="grid grid-cols-2 gap-2">
          <input
            className={inputClass}
            type="number"
            name="priceMin"
            min={0}
            placeholder="Min"
            defaultValue={filters.priceMin}
          />
          <input
            className={inputClass}
            type="number"
            name="priceMax"
            min={0}
            placeholder="Max"
            defaultValue={filters.priceMax}
          />
        </div>
      </label>
      <Select name="language" label="Language" defaultValue={filters.language}>
        <option value="">Any</option>
        {CATALOGUE_LANGUAGES.map((item) => (
          <option key={item.value} value={item.value}>
            {item.value}
          </option>
        ))}
      </Select>
      <div className="flex gap-2">
        <Button type="submit" className="flex-1">
          Apply
        </Button>
        <Button type="button" variant="ghost" className="flex-1" onClick={() => window.location.assign("/retreats")}>
          Reset all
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
