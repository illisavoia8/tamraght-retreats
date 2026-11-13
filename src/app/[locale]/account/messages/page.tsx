import { redirect } from "next/navigation";
import { Container } from "@/components/ui/container";
import { PortalNav } from "@/components/portal/nav";
import { requireSession } from "@/lib/session";
import { prisma } from "@/lib/db";
import { Link } from "@/i18n/navigation";

export default async function AccountMessagesPage() {
  const session = await requireSession();
  if (!session) redirect("/sign-in");
  const conversations = await prisma.conversation.findMany({
    where: { guestId: session.user.id },
    include: { messages: { orderBy: { createdAt: "desc" }, take: 1 } },
    orderBy: { updatedAt: "desc" },
  });

  return (
    <Container className="py-12">
      <h1 className="font-display text-4xl text-fuchsia">Messages</h1>
      <div className="mt-6">
        <PortalNav
          items={[
            { href: "/account", label: "Overview" },
            { href: "/account/requests", label: "Requests" },
            { href: "/account/favorites", label: "Favorites" },
            { href: "/account/messages", label: "Messages", current: true },
          ]}
        />
      </div>
      <ul className="space-y-3">
        {conversations.map((conversation) => (
          <li key={conversation.id} className="rounded-3xl bg-peach p-4">
            {conversation.bookingId ? (
              <Link href={`/account/bookings/${conversation.bookingId}`} className="underline">
                Open thread
              </Link>
            ) : (
              "Conversation"
            )}
            <p className="mt-2 text-sm">{conversation.messages[0]?.body}</p>
          </li>
        ))}
      </ul>
    </Container>
  );
}
