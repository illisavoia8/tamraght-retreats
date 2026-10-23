import { getTranslations } from "next-intl/server";
import { Container } from "@/components/ui/container";
import { env } from "@/lib/env";
import { getCommercialConfig } from "@/lib/settings";
import { paymentCapability } from "@/lib/payments/capability";
import { organizerCommissionPublicCopy, overrideHandlingCopy } from "@/lib/payments/copy";

export default async function TermsPage() {
  const t = await getTranslations("legal");
  const config = await getCommercialConfig();
  const capability = paymentCapability();

  return (
    <Container className="max-w-2xl py-14">
      <h1 className="font-display text-4xl text-fuchsia">{t("termsTitle")}</h1>
      <p className="mt-5 leading-7 text-stone">{t("operatorNote")}</p>
      <p className="mt-4 leading-7 text-stone">{organizerCommissionPublicCopy(capability, config.globalCommissionPercent, config.balanceDueDaysBefore)}</p>
      <p className="mt-4 leading-7 text-stone">
        Guests contact us by email to check availability. After confirmation they pay 20% of the
        total to Tamraght Retreats and 80% directly to the organizer. The 20% holds the reservation
        only after manual verification. The 80% is due {config.balanceDueDaysBefore} days before the
        start date, or both amounts are due immediately if confirmation is inside that window.
        Email or a receipt upload is not confirmation of payment.
      </p>
      <p className="mt-4 leading-7 text-stone">{overrideHandlingCopy()}</p>
      <p className="mt-4 text-sm text-stone">
        Operator: {env.legalEntityName || "[Legal entity name to be added]"}.
      </p>
    </Container>
  );
}
