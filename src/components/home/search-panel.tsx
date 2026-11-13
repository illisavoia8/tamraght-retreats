"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { HOME_CATEGORY_CUBES } from "@/lib/home-categories";

export function SearchPanel() {
  const router = useRouter();
  const t = useTranslations("search");

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const params = new URLSearchParams();
    for (const key of ["type", "start", "end", "guests"] as const) {
      const value = String(data.get(key) || "").trim();
      if (value) params.set(key, value);
    }
    router.push(`/retreats${params.toString() ? `?${params}` : ""}`);
  }

  return (
    <form
      onSubmit={onSubmit}
      className="grid gap-2 rounded-[1.6rem] bg-paper p-3 text-ink shadow-[0_20px_50px_-28px_rgba(53,40,32,0.45)] md:grid-cols-[1.15fr_1.45fr_6.5rem_auto] md:items-end md:p-2"
    >
      <Field label={t("category")}>
        <select name="type" className="min-h-11 bg-transparent text-sm outline-none">
          <option value="">{t("anyType")}</option>
          {HOME_CATEGORY_CUBES.map((category) => (
            <option key={category.slug} value={category.slug}>
              {category.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label={t("dates")}>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="date"
            name="start"
            aria-label={t("start")}
            className="min-h-11 bg-transparent text-sm outline-none"
          />
          <input
            type="date"
            name="end"
            aria-label={t("end")}
            className="min-h-11 bg-transparent text-sm outline-none"
          />
        </div>
      </Field>
      <Field label={t("guests")}>
        <input
          type="number"
          name="guests"
          min={1}
          max={20}
          defaultValue={1}
          className="min-h-11 bg-transparent text-sm outline-none"
        />
      </Field>
      <Button type="submit" variant="accent" className="w-full min-h-11 md:min-w-32">
        {t("submit")}
      </Button>
    </form>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1 rounded-2xl px-4 py-2">
      <span className="text-[0.7rem] uppercase tracking-[0.14em] text-muted">{label}</span>
      {children}
    </label>
  );
}
