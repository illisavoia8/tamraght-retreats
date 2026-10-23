import { redirect } from "next/navigation";
import { Container } from "@/components/ui/container";
import { AdminNav } from "@/components/portal/admin-nav";
import { Button } from "@/components/ui/button";
import { SelectField, TextAreaField } from "@/components/ui/field";
import { Panel } from "@/components/ui/panel";
import { requireAdmin } from "@/lib/session";
import { prisma } from "@/lib/db";
import { moderateReview } from "@/actions/admin";

export default async function AdminReviewsPage() {
  const session = await requireAdmin();
  if (!session) redirect("/");
  const reviews = await prisma.review.findMany({
    include: { booking: true, retreat: true },
    orderBy: { createdAt: "desc" },
  });

  return (
    <Container className="space-y-6 py-12">
      <h1 className="font-display text-4xl text-fuchsia">Reviews</h1>
      <AdminNav current="/admin/reviews" />
      {reviews.map((review) => (
        <Panel key={review.id} title={`${review.retreat.title} · ${review.overall}/5`}>
          <p className="text-sm">{review.body}</p>
          <p className="text-xs mt-2">
            {review.moderationStatus} · booking {review.booking.publicRef}
          </p>
          <form action={moderateReview.bind(null, review.id)} className="mt-3 grid gap-3 md:grid-cols-2">
            <SelectField label="Decision" name="decision">
              <option value="APPROVE">Approve</option>
              <option value="REJECT">Reject</option>
            </SelectField>
            <TextAreaField label="Audit note" name="note" />
            <Button type="submit">Save</Button>
          </form>
        </Panel>
      ))}
    </Container>
  );
}
