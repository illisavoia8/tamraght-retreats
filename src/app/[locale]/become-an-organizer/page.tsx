import { getTranslations } from "next-intl/server";
import { Button, ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { Field, TextAreaField } from "@/components/ui/field";
import { requireSession } from "@/lib/session";
import { prisma } from "@/lib/db";
import { submitOrganizerApplication } from "@/actions/organizer";

export async function generateMetadata() {
  const t = await getTranslations("become");
  return { title: t("title") };
}

export default async function BecomeOrganizerPage() {
  const t = await getTranslations("become");
  const session = await requireSession();
  const application = session
    ? await prisma.organizerApplication.findUnique({ where: { userId: session.user.id } })
    : null;

  return (
    <Container className="max-w-2xl py-14">
      <p className="text-xs uppercase tracking-[0.18em] text-orange">Organizers</p>
      <h1 className="mt-3 font-display text-4xl text-fuchsia">{t("title")}</h1>
      <p className="mt-5 text-lg leading-8 text-muted">{t("body")}</p>

      <section className="mt-8 rounded-3xl bg-peach p-6">
        <h2 className="font-display text-2xl text-fuchsia">How listing works</h2>
        <ul className="mt-3 grid gap-2 text-sm">
          <li>Organizers cannot publish themselves. An admin reviews every profile and listing.</li>
          <li>Guests send requests. This MVP does not take payments or confirm bookings automatically.</li>
          <li>Animal-welfare confirmation is required. A public badge appears only after admin approval.</li>
        </ul>
      </section>

      {!session ? (
        <div className="mt-8">
          <ButtonLink href="/sign-up">{t("cta")}</ButtonLink>
        </div>
      ) : application?.status === "SUBMITTED" || application?.status === "APPROVED" ? (
        <p className="mt-8 rounded-3xl bg-warm p-6">
          Application status: {application.status}.{" "}
          {application.status === "APPROVED" ? (
            <ButtonLink href="/host">Open organizer portal</ButtonLink>
          ) : (
            "Editorial review is in progress."
          )}
        </p>
      ) : (
        <form action={submitOrganizerApplication} className="mt-8 space-y-4 rounded-3xl bg-card p-6 ring-1 ring-line">
          <Field label="Contact name" name="contactName" defaultValue={session.user.name} required />
          <Field label="Organisation name" name="organizationName" required />
          <Field label="Phone" name="phone" />
          <Field label="Location" name="location" defaultValue="Tamraght, Morocco" />
          <Field label="Website" name="website" />
          <Field label="Instagram" name="instagram" />
          <Field label="Facebook" name="facebook" />
          <Field label="Legal name" name="legalName" />
          <TextAreaField label="Presentation" name="presentation" required />
          <TextAreaField label="Relevant experience" name="experience" />
          <label className="block text-sm">
            Supporting document (PDF or image)
            <input type="file" name="document" className="mt-2 block" />
          </label>
          <label className="flex gap-3 text-sm">
            <input type="checkbox" name="acceptTerms" required />
            I accept the organizer terms. Listings stay in draft or pending review until an admin
            approves them. I cannot publish myself.
          </label>
          <label className="flex gap-3 text-sm">
            <input type="checkbox" name="animalWelfare" required />
            I confirm this organizer does not use animal exploitation, entertainment animals,
            abusive riding or transport, captive attractions, or avoidable harm to animals.
          </label>
          <Button type="submit">Submit application</Button>
        </form>
      )}
    </Container>
  );
}
