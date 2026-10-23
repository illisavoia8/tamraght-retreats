import { getTranslations } from "next-intl/server";
import { Container } from "@/components/ui/container";

export default async function CookiesPage() {
  const t = await getTranslations("legal");

  return (
    <Container className="max-w-2xl py-14">
      <h1 className="font-display text-4xl text-fuchsia">{t("cookiesTitle")}</h1>
      <p className="mt-5 leading-7 text-stone">
        Essential cookies keep you signed in and protect forms. Analytics, if
        enabled later, will use a separate Tamraght Retreats account.
      </p>
    </Container>
  );
}
