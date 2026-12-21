import { getTranslations } from "next-intl/server";
import { Logo } from "@/components/brand/logo";
import { Container } from "@/components/ui/container";
import { NewsletterForm } from "@/components/home/newsletter-form";
import { Link } from "@/i18n/navigation";
import { MVP } from "@/lib/mvp";

export async function Footer() {
  const t = await getTranslations("footer");
  const newsletter = await getTranslations("newsletter");
  const year = new Date().getFullYear();

  return (
    <footer className="mt-auto bg-fuchsia-deep text-white">
      <Container className="space-y-12 py-14">
        <div className="max-w-xl space-y-4">
          <p className="text-xs uppercase tracking-[0.16em] text-peach-light">{t("stay")}</p>
          <h2 className="font-display text-3xl text-white">{newsletter("title")}</h2>
          <p className="text-sm leading-6 text-white/85">{newsletter("body")}</p>
          <NewsletterForm buttonVariant="accent" />
        </div>
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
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
        </div>
      </Container>
      <Container className="border-t border-white/20 py-6 text-xs text-white/75">
        © {year} {t("copyright")}
        {MVP.publicLaunch ? null : " · Private preview · noindex · test data only"}
      </Container>
    </footer>
  );
}
