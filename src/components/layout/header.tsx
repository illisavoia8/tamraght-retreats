"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Logo } from "@/components/brand/logo";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { Link } from "@/i18n/navigation";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/utils";

const links = [
  { href: "/retreats", key: "explore" },
  { href: "/become-an-organizer", key: "list" },
  { href: "/#how-it-works", key: "how" },
] as const;

export function Header() {
  const t = useTranslations("nav");
  const [open, setOpen] = useState(false);
  const { data: session } = authClient.useSession();

  async function signOut() {
    await authClient.signOut();
    window.location.href = "/";
  }

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-peach-light">
      <Container className="flex h-20 items-center justify-between gap-4">
        <Logo />
        <nav className="hidden items-center gap-7 text-sm text-fuchsia lg:flex">
          {links.map((link) => (
            <Link key={link.href} href={link.href} className="hover:text-orange">
              {t(link.key)}
            </Link>
          ))}
        </nav>
        <div className="hidden items-center gap-3 lg:flex">
          {session ? (
            <>
              <Link href="/account" className="text-sm text-fuchsia hover:text-orange">
                {t("account")}
              </Link>
              <Link href="/host" className="text-sm text-fuchsia hover:text-orange">
                {t("host")}
              </Link>
              {session.user.isAdmin ? (
                <Link href="/admin" className="text-sm text-fuchsia hover:text-orange">
                  {t("admin")}
                </Link>
              ) : null}
              <button type="button" onClick={signOut} className="text-sm text-muted hover:text-ink">
                {t("signOut")}
              </button>
            </>
          ) : (
            <>
              <Link href="/sign-in" className="text-sm text-fuchsia hover:text-orange">
                {t("signIn")}
              </Link>
              <ButtonLink href="/sign-up" className="min-h-10 px-5">
                {t("signUp")}
              </ButtonLink>
            </>
          )}
        </div>
        <button
          type="button"
          className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-line lg:hidden"
          aria-expanded={open}
          aria-label="Menu"
          onClick={() => setOpen((value) => !value)}
        >
          <span className="flex w-4 flex-col gap-1.5">
            <span className={cn("h-px bg-ink transition", open && "translate-y-1 rotate-45")} />
            <span className={cn("h-px bg-ink", open && "opacity-0")} />
            <span className={cn("h-px bg-ink transition", open && "-translate-y-1 -rotate-45")} />
          </span>
        </button>
      </Container>
      {open ? (
        <div className="border-t border-line bg-card px-5 py-5 lg:hidden">
          <div className="flex flex-col gap-4 text-base">
            {links.map((link) => (
              <Link key={link.href} href={link.href} onClick={() => setOpen(false)}>
                {t(link.key)}
              </Link>
            ))}
            {session ? (
              <>
                <Link href="/account" onClick={() => setOpen(false)}>
                  {t("account")}
                </Link>
                <Link href="/host" onClick={() => setOpen(false)}>
                  {t("host")}
                </Link>
                {session.user.isAdmin ? (
                  <Link href="/admin" onClick={() => setOpen(false)}>
                    {t("admin")}
                  </Link>
                ) : null}
                <button type="button" className="text-left text-muted" onClick={signOut}>
                  {t("signOut")}
                </button>
              </>
            ) : (
              <div className="flex flex-col gap-3 pt-2">
                <ButtonLink href="/sign-in" variant="ghost">
                  {t("signIn")}
                </ButtonLink>
                <ButtonLink href="/sign-up">{t("signUp")}</ButtonLink>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </header>
  );
}
