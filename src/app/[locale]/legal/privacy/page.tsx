import { getTranslations } from "next-intl/server";
import { Container } from "@/components/ui/container";
import { env } from "@/lib/env";

export default async function PrivacyPage() {
  const t = await getTranslations("legal");

  return (
    <Container className="max-w-2xl py-14">
      <h1 className="font-display text-4xl text-fuchsia">{t("privacyTitle")}</h1>
      <p className="mt-5 leading-7 text-stone">{t("operatorNote")}</p>
      <p className="mt-4 text-sm text-stone">
        Operator: {env.legalEntityName || "[Legal entity name to be added]"}
        {env.legalEntityAddress ? `, ${env.legalEntityAddress}` : ""}
        {`, ${env.legalEntityCountry}`}.
      </p>
    </Container>
  );
}
