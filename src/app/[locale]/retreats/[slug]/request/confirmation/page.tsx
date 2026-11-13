import { Container } from "@/components/ui/container";
import { ButtonLink } from "@/components/ui/button";

export const metadata = { robots: { index: false, follow: false } };

export default async function RequestConfirmationPage({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string; id?: string }>;
}) {
  const { ref, id } = await searchParams;
  return (
    <Container className="max-w-xl py-16">
      <p className="text-xs uppercase tracking-[0.16em] text-orange">Request received</p>
      <h1 className="mt-2 font-display text-4xl text-fuchsia">Thank you</h1>
      <p className="mt-4 text-muted">
        Your request {ref ? <strong>{ref}</strong> : "was received"}. This email and this page are
        not a booking confirmation and not a payment confirmation. An admin will update the status.
      </p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        {id ? (
          <ButtonLink href={`/account/requests/${id}`}>View in your account</ButtonLink>
        ) : (
          <ButtonLink href="/account/requests">Open your requests</ButtonLink>
        )}
        <ButtonLink href="/retreats" variant="ghost">
          Back to catalogue
        </ButtonLink>
      </div>
    </Container>
  );
}
