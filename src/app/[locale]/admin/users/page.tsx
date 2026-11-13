import { redirect } from "next/navigation";
import { Container } from "@/components/ui/container";
import { AdminNav } from "@/components/portal/admin-nav";
import { Panel, StatusBadge } from "@/components/ui/panel";
import { requireAdmin } from "@/lib/session";
import { prisma } from "@/lib/db";

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const session = await requireAdmin();
  if (!session) redirect("/");
  const { q } = await searchParams;
  const users = await prisma.user.findMany({
    where: q
      ? {
          OR: [
            { email: { contains: q, mode: "insensitive" } },
            { name: { contains: q, mode: "insensitive" } },
          ],
        }
      : undefined,
    include: { organizerProfile: true, guestProfile: true },
    orderBy: { createdAt: "desc" },
    take: 80,
  });

  return (
    <Container className="space-y-6 py-12">
      <h1 className="font-display text-4xl text-fuchsia">Users</h1>
      <AdminNav current="/admin/users" />
      <form>
        <input
          name="q"
          defaultValue={q}
          placeholder="Search name or email"
          className="min-h-12 rounded-2xl bg-card px-4 ring-1 ring-line"
        />
      </form>
      {users.map((user) => (
        <Panel key={user.id} title={user.name || user.email} tone="lilac">
          <p className="text-sm">
            {user.email} · <StatusBadge>{user.status}</StatusBadge>
            {user.isAdmin ? " · admin" : ""}
            {user.organizerProfile ? ` · organizer ${user.organizerProfile.status}` : " · guest"}
          </p>
          <p className="mt-2 text-sm text-muted">
            {user.guestProfile?.firstName || ""} {user.guestProfile?.lastName || ""}
          </p>
        </Panel>
      ))}
    </Container>
  );
}
