import { Container } from "@/components/ui/container";
import { Link } from "@/i18n/navigation";

export default function LocaleNotFound() {
  return (
    <Container className="max-w-xl py-24 text-center">
      <p className="text-xs uppercase tracking-[0.16em] text-orange">404</p>
      <h1 className="mt-2 font-display text-4xl text-fuchsia">Page not found</h1>
      <p className="mt-3 text-muted">This page is missing, unpublished, or not for this account.</p>
      <p className="mt-6">
        <Link href="/retreats" className="text-fuchsia underline">
          Back to catalogue
        </Link>
      </p>
    </Container>
  );
}
