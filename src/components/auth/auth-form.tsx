"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { authClient } from "@/lib/auth-client";

type Mode = "sign-in" | "sign-up" | "reset";

export function AuthForm({ mode, token }: { mode: Mode; token?: string }) {
  const t = useTranslations("auth");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") || "");
    const password = String(data.get("password") || "");
    const name = String(data.get("name") || "");

    try {
      if (mode === "sign-up") {
        const result = await authClient.signUp.email({ email, password, name });
        if (result.error) {
          setError(result.error.message || "Could not create account.");
          return;
        }
        const next = new URLSearchParams(window.location.search).get("next") || "/account";
        window.location.href = next;
        return;
      }

      if (mode === "reset" && token) {
        const result = await authClient.resetPassword({
          newPassword: password,
          token,
        });
        if (result.error) {
          setError(result.error.message || "Could not reset password.");
          return;
        }
        window.location.href = "/sign-in";
        return;
      }

      if (mode === "reset") {
        const result = await authClient.requestPasswordReset({
          email,
          redirectTo: "/reset-password",
        });
        if (result.error) {
          setError(result.error.message || "Could not send reset email.");
          return;
        }
        setResetSent(true);
        return;
      }

      const result = await authClient.signIn.email({ email, password });
      if (result.error) {
        setError(result.error.message || "Could not sign in.");
        return;
      }
      const next = new URLSearchParams(window.location.search).get("next") || "/account";
      window.location.href = next;
    } finally {
      setPending(false);
    }
  }

  if (mode === "reset" && resetSent) {
    return <p className="text-olive">{t("resetSent")}</p>;
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {mode === "sign-up" ? (
        <Field label={t("name")} name="name" autoComplete="name" required />
      ) : null}
      {mode === "reset" && token ? null : (
        <Field
          label={t("email")}
          name="email"
          type="email"
          autoComplete="email"
          required
        />
      )}
      {mode !== "reset" || token ? (
        <Field
          label={t("password")}
          name="password"
          type="password"
          autoComplete={mode === "sign-up" || token ? "new-password" : "current-password"}
          minLength={10}
          required
          hint={mode === "sign-up" ? t("passwordHint") : undefined}
        />
      ) : null}
      {error ? <p className="text-sm text-terracotta">{error}</p> : null}
      <Button type="submit" className="w-full" disabled={pending}>
        {mode === "sign-in"
          ? t("submitSignIn")
          : mode === "sign-up"
            ? t("submitSignUp")
            : t("resetSubmit")}
      </Button>
      {mode === "sign-in" ? (
        <p className="text-center text-sm text-stone">
          <Link href="/reset-password" className="underline">
            {t("forgot")}
          </Link>
          {" · "}
          {t("noAccount")}{" "}
          <Link href="/sign-up" className="text-fuchsia underline">
            {t("submitSignUp")}
          </Link>
        </p>
      ) : null}
      {mode === "sign-up" ? (
        <p className="text-center text-sm text-stone">
          {t("hasAccount")}{" "}
          <Link href="/sign-in" className="text-fuchsia underline">
            {t("submitSignIn")}
          </Link>
        </p>
      ) : null}
    </form>
  );
}

function Field({
  label,
  hint,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  hint?: string;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm text-fuchsia">{label}</span>
      <input
        className="min-h-12 w-full rounded-2xl border border-sand-deep bg-paper px-4 text-sm outline-none focus:border-fuchsia"
        {...props}
      />
      {hint ? <span className="block text-xs text-stone">{hint}</span> : null}
    </label>
  );
}
