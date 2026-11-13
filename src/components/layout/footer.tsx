import { getTranslations } from "next-intl/server";
import { Logo } from "@/components/brand/logo";
import { Container } from "@/components/ui/container";
import { Link } from "@/i18n/navigation";

export async function Footer() {
  const t = await getTranslations("footer");
  const year = new Date().getFullYear();

  return (
    <footer className="mt-auto bg-fuchsia-deep text-white">
      <Container className="grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-4">
        <div className="max-w-xs space-y-4">
          <Logo size="footer" inverted />
          <p className="text-sm leading-6 text-white/85">{t("tagline")}</p>
        </div>
        <div>
          <p className="mb-3 text-xs uppercase tracking-[0.16em] text-peach-light">{t("explore")}</p>
          <ul className="space-y-2 text-sm text-white">
            <li>
              <Link href="/retreats">Explore retreats</Link>
            </li>
            <li>
              <Link href="/#categories">Categories</Link>
            </li>
            <li>
              <Link href="/#how-it-works">How it works</Link>
            </li>
            <li>
              <a href="https://visitamraght.com/" rel="noreferrer">
                Discover Visitamraght
              </a>
            </li>
          </ul>
        </div>
        <div>
          <p className="mb-3 text-xs uppercase tracking-[0.16em] text-peach-light">{t("hosts")}</p>
          <ul className="space-y-2 text-sm text-white">
            <li>
              <Link href="/become-an-organizer">Become an organizer</Link>
            </li>
            <li>
              <Link href="/host">Organizer portal</Link>
            </li>
          </ul>
        </div>
        <div>
          <p className="mb-3 text-xs uppercase tracking-[0.16em] text-peach-light">{t("legal")}</p>
          <ul className="space-y-2 text-sm text-white">
            <li>
              <Link href="/legal/privacy">{t("privacy")}</Link>
            </li>
            <li>
              <Link href="/legal/terms">{t("terms")}</Link>
            </li>
            <li>
              <Link href="/legal/cookies">{t("cookies")}</Link>
            </li>
          </ul>
        </div>
      </Container>
      <Container className="border-t border-white/20 py-6 text-xs text-white/75">
        © {year} {t("copyright")} · Private preview · noindex · test data only
      </Container>
    </footer>
  );
}
