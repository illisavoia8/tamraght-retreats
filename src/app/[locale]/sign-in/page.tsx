import { getTranslations } from "next-intl/server";
import { AuthForm } from "@/components/auth/auth-form";
import { Container } from "@/components/ui/container";

export async function generateMetadata() {
  const t = await getTranslations("auth");
  return { title: t("signInTitle") };
}

export default async function SignInPage() {
  const t = await getTranslations("auth");

  return (
    <Container className="max-w-md py-14">
      <h1 className="font-display text-4xl text-fuchsia">{t("signInTitle")}</h1>
      <p className="mt-3 mb-8 text-stone">{t("signInBody")}</p>
      <AuthForm mode="sign-in" />
    </Container>
  );
}
