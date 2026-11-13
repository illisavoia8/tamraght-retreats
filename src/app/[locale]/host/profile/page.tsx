import { redirect } from "next/navigation";
import { Container } from "@/components/ui/container";
import { HostNav } from "@/components/portal/host-nav";
import { Button } from "@/components/ui/button";
import { Field, TextAreaField } from "@/components/ui/field";
import { Panel } from "@/components/ui/panel";
import { requireSession } from "@/lib/session";
import { prisma } from "@/lib/db";
import { saveHostProfile } from "@/actions/organizer";
import { acceptOrganizerAnimalWelfare } from "@/actions/welfare";
import { ANIMAL_WELFARE_STATEMENTS } from "@/lib/animal-welfare";
import { Link } from "@/i18n/navigation";
import { publicImageSrc } from "@/lib/uploads";

export default async function HostProfilePage() {
  const session = await requireSession();
  if (!session) redirect("/sign-in?next=/host/profile");
  const organizer = await prisma.organizerProfile.findUnique({
    where: { userId: session.user.id },
    include: { images: { orderBy: { sortOrder: "asc" } }, onboarding: true },
  });
  if (!organizer) redirect("/become-an-organizer");
  const cover = organizer.images.find((image) => image.role === "COVER" || image.role === "HERO");
  const logo = organizer.images.find((image) => image.role === "LOGO" || image.role === "PROFILE");

  return (
    <Container className="max-w-2xl space-y-6 py-12">
      <h1 className="font-display text-4xl text-fuchsia">Public organizer profile</h1>
      <p className="text-sm text-muted">
        Status: {organizer.status}. You cannot publish retreats yourself — admin approval is
        required.
      </p>
      {organizer.status === "APPROVED" ? <HostNav current="/host/profile" /> : null}
      <p className="text-sm">
        Public page:{" "}
        <Link href={`/organizers/${organizer.slug}`} className="text-fuchsia underline">
          /organizers/{organizer.slug}
        </Link>
      </p>
      <Panel title="Onboarding" tone="aqua">
        <ul className="space-y-1 text-sm">
          <li>Organizer review: {organizer.status.replaceAll("_", " ").toLowerCase()}</li>
          <li>Animal-welfare: {organizer.animalWelfareStatus.replaceAll("_", " ").toLowerCase()}</li>
          <li>Cover photo: {cover ? "uploaded" : "missing"}</li>
          <li>Logo: {logo ? "uploaded" : "missing"}</li>
        </ul>
      </Panel>
      {cover || logo ? (
        <div className="overflow-hidden rounded-3xl bg-peach">
          {cover ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={publicImageSrc(cover.storageKey)} alt="" className="aspect-[16/6] w-full object-cover" />
          ) : null}
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={publicImageSrc(logo.storageKey)} alt="" className="m-4 h-20 w-20 rounded-2xl object-cover" />
          ) : null}
        </div>
      ) : null}
      <form action={saveHostProfile} className="space-y-4 rounded-3xl bg-card p-6 ring-1 ring-line">
        <Field label="Name" name="displayName" defaultValue={organizer.displayName} />
        <TextAreaField label="Description" name="bio" defaultValue={organizer.bio ?? ""} />
        <Field
          label="Tamraght location"
          name="locationLabel"
          defaultValue={organizer.locationLabel ?? "Tamraght, Morocco"}
        />
        <Field label="Contact email" name="contactEmail" defaultValue={organizer.contactEmail ?? ""} />
        <Field label="Phone" name="phone" defaultValue={organizer.phone ?? ""} />
        <Field label="WhatsApp" name="whatsapp" defaultValue={organizer.whatsapp ?? ""} />
        <Field label="Website" name="website" defaultValue={organizer.website ?? ""} />
        <Field label="Instagram" name="instagram" defaultValue={organizer.instagram ?? ""} />
        <Field label="Facebook" name="facebook" defaultValue={organizer.facebook ?? ""} />
        <label className="block text-sm">
          Cover photo
          <input type="file" name="cover" accept="image/*" className="mt-2 block" />
        </label>
        <label className="block text-sm">
          Logo
          <input type="file" name="logo" accept="image/*" className="mt-2 block" />
        </label>
        <label className="block text-sm">
          Gallery image
          <input type="file" name="gallery" accept="image/*" className="mt-2 block" />
        </label>
        <Button type="submit">Save profile</Button>
      </form>
      <Panel title="Animal-welfare declaration" tone="lilac">
        <ul className="list-disc pl-5 text-sm text-muted">
          {ANIMAL_WELFARE_STATEMENTS.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <p className="mt-3 text-sm">Current status: {organizer.animalWelfareStatus}</p>
        {organizer.animalWelfareStatus === "NOT_SUBMITTED" ? (
          <form action={acceptOrganizerAnimalWelfare} className="mt-4">
            <Button type="submit">I confirm this declaration</Button>
          </form>
        ) : (
          <p className="mt-3 text-sm">
            Accepted {organizer.animalWelfareAcceptedAt?.toISOString().slice(0, 10)}. A public badge
            appears only after manual admin approval.
          </p>
        )}
      </Panel>
    </Container>
  );
}
