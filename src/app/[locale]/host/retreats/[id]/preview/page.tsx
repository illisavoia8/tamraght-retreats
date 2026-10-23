import { notFound, redirect } from "next/navigation";
import { Container } from "@/components/ui/container";
import { requireSession } from "@/lib/session";
import { prisma } from "@/lib/db";
import { ButtonLink } from "@/components/ui/button";

export default async function PreviewPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireSession();
  if (!session) redirect("/sign-in");
  const organizer = await prisma.organizerProfile.findUnique({ where: { userId: session.user.id } });
  if (!organizer) redirect("/host");
  const { id } = await params;
  const retreat = await prisma.retreat.findFirst({
    where: { id, organizerId: organizer.id },
    include: { editions: true, extras: true, programDays: true },
  });
  if (!retreat) notFound();

  return (
    <Container className="py-12">
      <p className="text-xs uppercase tracking-[0.16em] text-orange">Private preview</p>
      <h1 className="mt-2 font-display text-4xl text-fuchsia">{retreat.title}</h1>
      <p className="mt-3 text-muted">{retreat.shortDescription}</p>
      <p className="mt-4">{retreat.fullDescription}</p>
      <ul className="mt-6 space-y-2">
        {retreat.programDays.map((day) => (
          <li key={day.id}>
            Day {day.dayNumber}: {day.title}
          </li>
        ))}
      </ul>
      <div className="mt-8">
        <ButtonLink href={`/host/retreats/${id}`}>Back to wizard</ButtonLink>
      </div>
    </Container>
  );
}
