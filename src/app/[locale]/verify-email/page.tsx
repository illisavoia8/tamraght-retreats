import { getTranslations } from "next-intl/server";
import { Container } from "@/components/ui/container";

export default async function VerifyEmailPage() {
  const t = await getTranslations("auth");

  return (
    <Container className="max-w-md py-20">
      <h1 className="font-display text-4xl text-fuchsia">{t("verifyTitle")}</h1>
      <p className="mt-4 text-stone">{t("verifyBody")}</p>
    </Container>
  );
}
