import { getTranslations } from "next-intl/server";
import { AuthForm } from "@/components/auth/auth-form";
import { Container } from "@/components/ui/container";

export default async function ResetPasswordPage() {
  const t = await getTranslations("auth");

  return (
    <Container className="max-w-md py-14">
      <h1 className="font-display text-4xl text-fuchsia">{t("resetTitle")}</h1>
      <p className="mt-3 mb-8 text-stone">{t("resetBody")}</p>
      <AuthForm mode="reset" />
    </Container>
  );
}
