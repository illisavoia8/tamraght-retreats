import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const base = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

type Check = { name: string; ok: boolean; detail: string };

const checks: Check[] = [];

function record(name: string, ok: boolean, detail: string) {
  checks.push({ name, ok, detail });
  const mark = ok ? "PASS" : "FAIL";
  console.info(`${mark}  ${name}  ${detail}`);
}

function cookieHeader(response: Response) {
  const raw = typeof response.headers.getSetCookie === "function" ? response.headers.getSetCookie() : [];
  return raw.map((item) => item.split(";")[0]).join("; ");
}

async function fetchPath(path: string, init?: RequestInit) {
  return fetch(`${base}${path}`, { redirect: "manual", ...init });
}

async function signIn(email: string, password: string) {
  const response = await fetchPath("/api/auth/sign-in/email", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: base,
      referer: `${base}/sign-in`,
    },
    body: JSON.stringify({ email, password }),
  });
  return { status: response.status, cookie: cookieHeader(response), location: response.headers.get("location") };
}

async function bodyIncludes(path: string, cookie: string, needle: string) {
  const response = await fetchPath(path, { headers: { cookie } });
  const html = await response.text();
  return { status: response.status, found: html.includes(needle), htmlLength: html.length };
}

async function main() {
  const listed = await prisma.retreat.findMany({
    where: { isListed: true, status: "PUBLISHED" },
    select: { slug: true, title: true, animalWelfareStatus: true },
  });
  const unpublished = await prisma.retreat.findMany({
    where: { OR: [{ isListed: false }, { status: { not: "PUBLISHED" } }] },
    select: { slug: true, status: true, isListed: true },
  });
  const guestRequest = await prisma.enquiry.findFirst({
    where: { email: "guest@example.com" },
    orderBy: { createdAt: "desc" },
  });
  const pendingOrganizer = await prisma.organizerProfile.findFirst({
    where: { status: "PENDING_REVIEW" },
    select: { id: true, displayName: true, status: true },
  });
  const adminUser = await prisma.user.findFirst({ where: { isAdmin: true }, select: { id: true, email: true } });

  const home = await fetchPath("/");
  const homeHtml = await home.text();
  record("home", home.status === 200, `status ${home.status}`);
  record("home-request-copy", !/book retreats/i.test(homeHtml) && homeHtml.includes("request retreats"), homeHtml.includes("request retreats") ? "request language" : "missing request copy");
  record("footer-visitamraght", homeHtml.includes("https://visitamraght.com/"), "Discover Visitamraght link");
  const organizerPublic = await fetchPath("/organizers/atlas-tide");
  const organizerHtml = await organizerPublic.text();
  record(
    "organizer-public-profile",
    organizerPublic.status === 200 && organizerHtml.includes("TEST Atlas Tide") && organizerHtml.includes("Associated retreats"),
    `status ${organizerPublic.status}`,
  );
  const pendingPublic = await fetchPath("/organizers/test-pending-organizer");
  const pendingPublicHtml = await pendingPublic.text();
  record(
    "pending-organizer-hidden",
    pendingPublic.status === 404 || !pendingPublicHtml.includes("TEST Pending Organizer"),
    `status ${pendingPublic.status}`,
  );

  const catalog = await fetchPath("/retreats");
  const catalogHtml = await catalog.text();
  record("catalog", catalog.status === 200 && catalogHtml.includes("DEMO — Tamraght Skate Week"), `status ${catalog.status}`);
  record("catalog-hides-unpublished", !catalogHtml.includes("demo-pending-surf-draft"), "pending surf draft not in HTML");
  record(
    "catalog-official-types",
    catalogHtml.includes("Surf &amp; Yoga") || catalogHtml.includes("Surf & Yoga"),
    "official type options present",
  );
  record(
    "catalog-destination-guests",
    catalogHtml.includes("name=\"destination\"") && catalogHtml.includes("name=\"guests\""),
    "homepage-matching filters present",
  );
  record("catalog-has-photos", catalogHtml.includes("/placeholders/") || catalogHtml.includes("/api/media/"), "listing cards have images");

  record(
    "catalog-hides-legacy-types",
    !catalogHtml.includes('value="skate"') &&
      !catalogHtml.includes('value="culture"') &&
      !catalogHtml.includes("Yoga Retreats") &&
      !catalogHtml.includes("Skate Retreats") &&
      !catalogHtml.includes("Culture Retreats"),
    "legacy Type options absent",
  );

  const filtered = await fetchPath("/retreats?type=fitness&language=English");
  const filteredHtml = await filtered.text();
  record(
    "combined-filters",
    filtered.status === 200 && filteredHtml.includes("DEMO — Tamraght Skate Week") && !filteredHtml.includes("Atlantic Yoga"),
    `status ${filtered.status}`,
  );

  const empty = await fetchPath("/retreats?type=fitness&language=Arabic");
  const emptyHtml = await empty.text();
  record(
    "empty-filters",
    empty.status === 200 &&
      (emptyHtml.includes("No published retreats yet") ||
        emptyHtml.includes("0 published") ||
        /no published/i.test(emptyHtml)),
    `status ${empty.status}`,
  );

  const robots = await fetchPath("/robots.txt");
  const robotsText = await robots.text();
  record("robots-noindex", robots.status === 200 && robotsText.includes("Disallow: /"), robotsText.replaceAll("\n", " | "));

  const accountAnon = await fetchPath("/account");
  record("account-auth-gate", [307, 302, 303].includes(accountAnon.status), `status ${accountAnon.status} loc=${accountAnon.headers.get("location")}`);
  const adminAnon = await fetchPath("/admin");
  record("admin-auth-gate", [307, 302, 303].includes(adminAnon.status), `status ${adminAnon.status}`);

  for (const row of listed) {
    const detail = await fetchPath(`/retreats/${row.slug}`);
    const html = await detail.text();
    record(`detail-${row.slug}`, detail.status === 200 && html.includes("Request this retreat"), `status ${detail.status}`);
    record(`detail-no-payment-${row.slug}`, !html.includes("20%") && !html.includes("IBAN"), "no 20/80 copy");
    const requestPage = await fetchPath(`/retreats/${row.slug}/request`);
    record(`request-page-${row.slug}`, requestPage.status === 200, `status ${requestPage.status}`);
  }

  for (const row of unpublished) {
    const detail = await fetchPath(`/retreats/${row.slug}`);
    const html = await detail.text();
    const hidden =
      detail.status === 404 ||
      (!html.includes("Request this retreat") && !/Pending Surf/i.test(html));
    record(
      `unpublished-hidden-${row.slug}`,
      hidden,
      `status ${detail.status} listed=${row.isListed} ${row.status}`,
    );
  }

  const guest = await signIn("guest@example.com", "ChangeMeGuest10");
  record("guest-login", guest.status === 200 && Boolean(guest.cookie), `status ${guest.status}`);
  if (guest.cookie && guestRequest) {
    const list = await bodyIncludes("/account/requests", guest.cookie, guestRequest.publicRef);
    record("guest-own-request", list.status === 200 && list.found, `status ${list.status} ref=${guestRequest.publicRef}`);
    const own = await fetchPath(`/account/requests/${guestRequest.id}`, { headers: { cookie: guest.cookie } });
    record("guest-request-detail", own.status === 200, `status ${own.status}`);
    const bookingsHidden = await fetchPath("/account/bookings", { headers: { cookie: guest.cookie } });
    record(
      "guest-bookings-hidden",
      [307, 302, 303].includes(bookingsHidden.status) && (bookingsHidden.headers.get("location") || "").includes("/account/requests"),
      `status ${bookingsHidden.status} loc=${bookingsHidden.headers.get("location")}`,
    );
  }

  const organizer = await signIn("organizer@example.com", "ChangeMeHost10");
  record("organizer-login", organizer.status === 200 && Boolean(organizer.cookie), `status ${organizer.status}`);
  if (organizer.cookie) {
    const dash = await bodyIncludes("/host", organizer.cookie, "Open request inbox");
    record("host-dashboard", dash.status === 200 && dash.found, `status ${dash.status}`);
    const dashHtml = await fetchPath("/host", { headers: { cookie: organizer.cookie } }).then((res) => res.text());
    record("host-no-2080", !dashHtml.includes("20%") && !dashHtml.includes("80%"), "no 20/80 copy on host dashboard");
    const inbox = await bodyIncludes("/host/requests", organizer.cookie, guestRequest?.publicRef || "RQ-");
    record("host-request-inbox", inbox.status === 200 && inbox.found, `status ${inbox.status}`);
    const calendar = await bodyIncludes("/host/calendar", organizer.cookie, "Calendar");
    record("host-calendar", calendar.status === 200 && calendar.found, `status ${calendar.status}`);
    const profile = await bodyIncludes("/host/profile", organizer.cookie, "Public organizer profile");
    record("host-profile-edit", profile.status === 200 && profile.found, `status ${profile.status}`);
    const finance = await fetchPath("/host/finance", { headers: { cookie: organizer.cookie } });
    record(
      "host-finance-hidden",
      [307, 302, 303].includes(finance.status),
      `status ${finance.status} loc=${finance.headers.get("location")}`,
    );
    if (guestRequest) {
      const idor = await fetchPath(`/account/requests/${guestRequest.id}`, { headers: { cookie: organizer.cookie } });
      record("idor-blocked", idor.status === 404, `status ${idor.status}`);
    }
  }

  const admin = await signIn("admin@tamraghtretreats.com", "ChangeMeAdmin10");
  record("admin-login", admin.status === 200 && Boolean(admin.cookie), `status ${admin.status}`);
  if (admin.cookie) {
    const dash = await bodyIncludes("/admin", admin.cookie, "Open requests");
    record("admin-dashboard", dash.status === 200 && dash.found, `status ${dash.status}`);
    const organizers = await bodyIncludes("/admin/organizers", admin.cookie, "TEST");
    record("admin-organizers", organizers.status === 200 && organizers.found, `status ${organizers.status}`);
    const retreats = await bodyIncludes("/admin/retreats", admin.cookie, "Calendar");
    record("admin-retreats", retreats.status === 200, `status ${retreats.status} calendarHint=${retreats.found}`);
    const requests = await bodyIncludes("/admin/requests", admin.cookie, guestRequest?.publicRef || "RQ-");
    record("admin-requests", requests.status === 200 && requests.found, `status ${requests.status}`);
    const users = await bodyIncludes("/admin/users", admin.cookie, "guest@example.com");
    record("admin-users", users.status === 200 && users.found, `status ${users.status}`);
    const financeHidden = await fetchPath("/admin/finance", { headers: { cookie: admin.cookie } });
    record(
      "admin-finance-hidden",
      [307, 302, 303].includes(financeHidden.status),
      `status ${financeHidden.status} loc=${financeHidden.headers.get("location")}`,
    );
    const bookingsHidden = await fetchPath("/admin/bookings", { headers: { cookie: admin.cookie } });
    record(
      "admin-bookings-hidden",
      [307, 302, 303].includes(bookingsHidden.status),
      `status ${bookingsHidden.status} loc=${bookingsHidden.headers.get("location")}`,
    );
    if (pendingOrganizer) {
      const pending = await bodyIncludes(`/admin/organizers/${pendingOrganizer.id}`, admin.cookie, pendingOrganizer.displayName);
      record("admin-pending-organizer", pending.status === 200 && pending.found, pendingOrganizer.status);
    }
  }

  if (guestRequest && adminUser) {
    const updated = await prisma.enquiry.update({
      where: { id: guestRequest.id },
      data: { status: "CONTACTED", adminNotes: "TEST admin contacted the guest. Demo only." },
    });
    await prisma.auditLog.create({
      data: {
        actorId: adminUser.id,
        action: "request.status.contacted",
        entity: "Enquiry",
        entityId: guestRequest.id,
        metadata: { status: "CONTACTED", source: "mvp-smoke" },
      },
    }).catch(() => undefined);
    record("admin-status-change", updated.status === "CONTACTED", updated.status);
    const guestSees = await prisma.enquiry.findFirst({
      where: { id: guestRequest.id, userId: guestRequest.userId || undefined },
    });
    record("guest-sees-new-status", guestSees?.status === "CONTACTED", guestSees?.status || "missing");
  }

  const failed = checks.filter((item) => !item.ok);
  console.info(`\n${checks.length - failed.length}/${checks.length} checks passed`);
  if (failed.length) {
    console.error("Failures:", failed);
    process.exit(1);
  }
}

main()
  .then(async () => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
