"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

export function NewsletterForm({
  buttonVariant = "primary",
}: {
  buttonVariant?: "primary" | "accent";
}) {
  const t = useTranslations("newsletter");
  const [status, setStatus] = useState<"idle" | "ok" | "error">("idle");

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const email = String(new FormData(form).get("email") || "");
    const response = await fetch("/api/newsletter", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    setStatus(response.ok ? "ok" : "error");
    if (response.ok) {
      form.reset();
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3 sm:flex-row">
      <label className="sr-only" htmlFor="newsletter-email">
        {t("placeholder")}
      </label>
      <input
        id="newsletter-email"
        name="email"
        type="email"
        required
        placeholder={t("placeholder")}
        className="min-h-12 flex-1 rounded-full border border-sand-deep bg-paper px-5 text-sm outline-none focus:border-fuchsia"
      />
      <Button type="submit" variant={buttonVariant}>
        {t("submit")}
      </Button>
      {status === "ok" ? (
        <p className="self-center text-sm text-olive">{t("success")}</p>
      ) : null}
      {status === "error" ? (
        <p className="self-center text-sm text-terracotta">{t("error")}</p>
      ) : null}
    </form>
  );
}
