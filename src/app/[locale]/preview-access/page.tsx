import { Container } from "@/components/ui/container";
import { PreviewUnlockForm } from "@/components/preview/unlock-form";
import { previewGateEnabled } from "@/lib/preview-gate";
import { redirect } from "next/navigation";

export const metadata = { robots: { index: false, follow: false } };

export default async function PreviewAccessPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  if (!previewGateEnabled()) redirect("/");
  const query = await searchParams;
  const next = query.next && query.next.startsWith("/") ? query.next : "/";

  return (
    <Container className="max-w-md py-16">
      <p className="text-xs uppercase tracking-[0.16em] text-orange">Private preview</p>
      <h1 className="mt-2 font-display text-4xl text-fuchsia">Access Tamraght Retreats</h1>
      <p className="mt-3 text-muted">
        This preview is not public. Enter the access code to continue. Search engines are blocked.
      </p>
      <div className="mt-8">
        <PreviewUnlockForm next={next} />
      </div>
    </Container>
  );
}
