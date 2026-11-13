import { redirect } from "next/navigation";
import { Container } from "@/components/ui/container";
import { HostNav } from "@/components/portal/host-nav";
import { Panel, StatusBadge } from "@/components/ui/panel";
import { Button, ButtonLink } from "@/components/ui/button";
import { requireSession } from "@/lib/session";
import { prisma } from "@/lib/db";
import { createRetreatDraft } from "@/actions/organizer";
import { Link } from "@/i18n/navigation";
import { REQUEST_STATUS_LABELS, isRequestStatus } from "@/lib/requests/status";

export default async function HostPage() {
  const session = await requireSession();
  if (!session) redirect("/sign-in?next=/host");
  const organizer = await prisma.organizerProfile.findUnique({
    where: { userId: session.user.id },
    include: {
      retreats: { orderBy: { updatedAt: "desc" } },
      onboarding: true,
      images: true,
    },
  });
  const application = await prisma.organizerApplication.findUnique({
    where: { userId: session.user.id },
  });

  if (!organizer || organizer.status !== "APPROVED") {
    return (
      <Container className="max-w-2xl py-14">
        <h1 className="font-display text-4xl text-fuchsia">Organizer portal</h1>
        <p className="mt-4 text-muted">
          {application
            ? `Application status: ${application.status}. You will get access after editorial approval.`
            : "Apply to become an organizer first."}
        </p>
        <div className="mt-6">
          <ButtonLink href="/become-an-organizer">Become an organizer</ButtonLink>
        </div>
      </Container>
    );
  }

  const requests = await prisma.enquiry.findMany({
    where: { organizerId: organizer.id },
    include: { retreat: true },
    orderBy: { createdAt: "desc" },
    take: 8,
  });
  const openRequests = requests.filter((row) =>
    ["NEW", "CONTACTED", "IN_REVIEW", "APPROVED", "CONFIRMED"].includes(row.status),
  ).length;
  const listedCount = organizer.retreats.filter(
    (retreat) => retreat.isListed && retreat.status === "PUBLISHED",
  ).length;
  const pendingCount = organizer.retreats.filter((retreat) =>
    ["DRAFT", "PENDING_REVIEW", "SUBMITTED", "IN_REVIEW"].includes(retreat.status),
  ).length;

  return (
    <Container className="py-12">
      <h1 className="font-display text-4xl text-fuchsia">{organizer.displayName}</h1>
      <p className="mt-2 text-muted">
        Organizer workspace. Guests send requests — this is not instant booking and not a payment.
      </p>
      <div className="mt-6">
        <HostNav current="/host" />
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <Panel title="Onboarding" tone="lilac">
          <ul className="space-y-1 text-sm">
            <li>Profile: {organizer.status.replaceAll("_", " ").toLowerCase()}</li>
            <li>Animal-welfare: {organizer.animalWelfareStatus.replaceAll("_", " ").toLowerCase()}</li>
            <li>Public photos: {organizer.images.length ? "added" : "add a cover and logo"}</li>
            {organizer.onboarding ? <li>Wizard step {organizer.onboarding.currentStep}</li> : null}
          </ul>
          <Link href="/host/profile" className="mt-3 inline-block text-sm underline">
            Edit public profile
          </Link>
        </Panel>
        <Panel title="Listings">
          <p className="text-3xl">{listedCount}</p>
          <p className="text-sm text-muted">{pendingCount} in draft or review</p>
          <form action={createRetreatDraft} className="mt-4">
            <Button type="submit">New retreat draft</Button>
          </form>
        </Panel>
        <Panel title="Open requests" tone="aqua">
          <p className="text-3xl">{openRequests}</p>
          <Link href="/host/requests" className="mt-3 inline-block text-sm underline">
            Open request inbox
          </Link>
        </Panel>
      </div>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <Panel title="Your retreats" tone="lilac">
          <ul className="space-y-2 text-sm">
            {organizer.retreats.length ? (
              organizer.retreats.map((retreat) => (
                <li key={retreat.id}>
                  <Link href={`/host/retreats/${retreat.id}`} className="underline">
                    {retreat.title}
                  </Link>{" "}
                  <StatusBadge>{retreat.status}</StatusBadge>{" "}
                  {retreat.isListed ? "listed" : "not listed"}
                </li>
              ))
            ) : (
              <li>No listings yet.</li>
            )}
          </ul>
        </Panel>
        <Panel title="Guest requests" tone="aqua">
          {requests.length ? (
            <ul className="space-y-2 text-sm">
              {requests.map((request) => (
                <li key={request.id}>
                  <Link href={`/host/requests/${request.id}`} className="underline">
                    {request.publicRef}
                  </Link>{" "}
                  · {request.retreat.title} ·{" "}
                  <StatusBadge>
                    {isRequestStatus(request.status)
                      ? REQUEST_STATUS_LABELS[request.status]
                      : request.status}
                  </StatusBadge>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm">No guest requests yet. They appear here after someone enquires.</p>
          )}
        </Panel>
      </div>
    </Container>
  );
}
