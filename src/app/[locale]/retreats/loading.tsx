import { Container } from "@/components/ui/container";

export default function RetreatsLoading() {
  return (
    <Container className="py-16">
      <p className="text-sm text-muted">Loading retreats…</p>
      <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <div key={index} className="h-72 animate-pulse rounded-3xl bg-peach" />
        ))}
      </div>
    </Container>
  );
}
