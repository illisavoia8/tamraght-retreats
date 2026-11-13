import { getTranslations } from "next-intl/server";
import { AuthForm } from "@/components/auth/auth-form";
import { Container } from "@/components/ui/container";

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const t = await getTranslations("auth");
  const { token } = await searchParams;

  return (
    <Container className="max-w-md py-14">
      <h1 className="font-display text-4xl text-fuchsia">{t("resetTitle")}</h1>
      <p className="mt-3 mb-8 text-stone">
        {token ? "Choose a new password of at least 10 characters." : t("resetBody")}
      </p>
      <AuthForm mode="reset" token={token} />
    </Container>
  );
}
