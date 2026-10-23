import { redirect } from "next/navigation";
import { Container } from "@/components/ui/container";
import { AdminNav } from "@/components/portal/admin-nav";
import { requireAdmin } from "@/lib/session";
import { prisma } from "@/lib/db";
import { resendEmailAction } from "@/actions/admin";
import { Button } from "@/components/ui/button";
import { toCsv } from "@/lib/csv";

export default async function AdminAuditPage() {
  const session = await requireAdmin();
  if (!session) redirect("/");
  const [logs, emails, notifications] = await Promise.all([
    prisma.auditLog.findMany({ include: { actor: true }, orderBy: { createdAt: "desc" }, take: 80 }),
    prisma.emailDispatch.findMany({ orderBy: { createdAt: "desc" }, take: 40 }),
    prisma.notification.findMany({ orderBy: { createdAt: "desc" }, take: 20 }),
  ]);
  const csv = toCsv(
    logs.map((log) => ({
      at: log.createdAt.toISOString(),
      actor: log.actor?.email,
      action: log.action,
      entity: log.entity,
      entityId: log.entityId,
    })),
  );

  return (
    <Container className="space-y-6 py-12">
      <h1 className="font-display text-4xl text-fuchsia">Audit and notifications</h1>
      <AdminNav current="/admin/audit" />
      <a className="text-sm underline" href={`data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`} download="audit.csv">
        Export audit CSV
      </a>
      <section className="rounded-3xl bg-peach p-6">
        <h2 className="font-display text-2xl text-fuchsia">Audit log</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {logs.map((log) => (
            <li key={log.id}>
              {log.createdAt.toISOString()} · {log.actor?.email ?? "system"} · {log.action} · {log.entity}{" "}
              {log.entityId}
            </li>
          ))}
        </ul>
      </section>
      <section className="rounded-3xl bg-warm p-6">
        <h2 className="font-display text-2xl text-fuchsia">Emails</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {emails.map((email) => (
            <li key={email.id} className="flex flex-wrap items-center justify-between gap-2">
              <span>
                {email.template} · {email.to} · {email.status}
              </span>
              <form action={resendEmailAction.bind(null, email.id)}>
                <Button type="submit" variant="ghost">
                  Resend
                </Button>
              </form>
            </li>
          ))}
        </ul>
      </section>
      <section className="rounded-3xl bg-card p-6 ring-1 ring-line">
        <h2 className="font-display text-2xl text-fuchsia">Notifications</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {notifications.map((item) => (
            <li key={item.id}>
              {item.title} · {item.body}
            </li>
          ))}
        </ul>
      </section>
    </Container>
  );
}
