import { getTranslations } from "next-intl/server";
import { Container } from "@/components/ui/container";
import { env } from "@/lib/env";

export default async function TermsPage() {
  const t = await getTranslations("legal");

  return (
    <Container className="max-w-2xl py-14">
      <h1 className="font-display text-4xl text-fuchsia">{t("termsTitle")}</h1>
      <p className="mt-5 leading-7 text-stone">{t("operatorNote")}</p>
      <p className="mt-4 leading-7 text-stone">
        This private preview is request-based. Sending a request is not a booking. An email or
        receipt does not confirm availability or payment. Payments are not active on this MVP.
      </p>
      <p className="mt-4 leading-7 text-stone">
        Organizers confirm they do not use animal exploitation, entertainment animals, abusive
        riding or transport, captive attractions, or avoidable harm. A public animal-welfare badge
        appears only after manual admin approval.
      </p>
      <p className="mt-4 text-sm text-stone">
        Operator: {env.legalEntityName || "[Legal entity name to be added]"}.
      </p>
    </Container>
  );
}
