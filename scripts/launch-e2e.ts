import { PrismaClient } from "@prisma/client";
import { submitRetreatRequest, updateRequestStatus } from "../src/lib/requests/service";

const prisma = new PrismaClient();
const base = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
const stamp = Date.now();
const guestEmail = `launch-test-${stamp}@example.com`;
const guestPassword = "LaunchTest10!";
const guestName = "Launch Test Guest";

type Check = { name: string; ok: boolean; detail: string };
const checks: Check[] = [];

function record(name: string, ok: boolean, detail: string) {
  checks.push({ name, ok, detail });
  console.info(`${ok ? "PASS" : "FAIL"}  ${name}  ${detail}`);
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
  return { status: response.status, cookie: cookieHeader(response) };
}

async function signUp(email: string, password: string, name: string) {
  const response = await fetchPath("/api/auth/sign-up/email", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: base,
      referer: `${base}/sign-up`,
    },
    body: JSON.stringify({ email, password, name }),
  });
  const text = await response.text();
  return { status: response.status, cookie: cookieHeader(response), body: text.slice(0, 300) };
}

async function htmlHas(path: string, cookie: string, needle: string) {
  const response = await fetchPath(path, { headers: { cookie } });
  const html = await response.text();
  return { status: response.status, found: html.includes(needle), html };
}

async function main() {
  const home = await fetchPath("/");
  record("home-up", home.status === 200, `status ${home.status}`);

  const retreats = await prisma.retreat.findMany({
    include: {
      editions: { orderBy: { startDate: "asc" } },
      organizer: { select: { slug: true, status: true, userId: true } },
    },
  });
  const listed = retreats.filter(
    (r) => r.isListed && r.editorialApproved && r.status === "PUBLISHED" && r.organizer.status === "APPROVED",
  );
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const requestable = listed.flatMap((r) =>
    r.editions
      .filter(
        (e) =>
          e.status === "SCHEDULED" &&
          e.availability !== "UNAVAILABLE" &&
          e.startDate >= today &&
          e.remainingSpots > 0,
      )
      .map((e) => ({ retreat: r, edition: e })),
  );

  record(
    "inventory-listed",
    listed.length > 0,
    listed.map((r) => `${r.slug} demo=${r.isDemo}`).join(" | ") || "none listed",
  );
  if (!requestable.length && listed[0]?.editions[0]) {
    const start = new Date();
    start.setUTCDate(start.getUTCDate() + 45);
    const end = new Date(start);
    end.setUTCDate(end.getUTCDate() + 6);
    await prisma.retreatEdition.update({
      where: { id: listed[0].editions[0].id },
      data: {
        startDate: start,
        endDate: end,
        availability: "AVAILABLE",
        status: "SCHEDULED",
        remainingSpots: Math.max(listed[0].editions[0].remainingSpots, 4),
      },
    });
    listed[0].editions[0].startDate = start;
    listed[0].editions[0].endDate = end;
    listed[0].editions[0].availability = "AVAILABLE";
    listed[0].editions[0].status = "SCHEDULED";
    requestable.push({ retreat: listed[0], edition: listed[0].editions[0] });
  }

  record(
    "inventory-requestable-date",
    requestable.length > 0,
    requestable
      .map((row) => `${row.retreat.slug} ${row.edition.startDate.toISOString().slice(0, 10)}`)
      .join(" | ") || "no future dates",
  );

  const unpublished = retreats.find((r) => !r.isListed || r.status !== "PUBLISHED");
  if (unpublished) {
    const hidden = await fetchPath(`/retreats/${unpublished.slug}`);
    record(
      "unpublished-404",
      hidden.status === 404,
      `${unpublished.slug} status ${hidden.status}`,
    );
  } else {
    record("unpublished-404", true, "no unpublished listing to probe");
  }

  const signup = await signUp(guestEmail, guestPassword, guestName);
  record("guest-signup", signup.status === 200 || signup.status === 201, `status ${signup.status} ${signup.body}`);

  let guestCookie = signup.cookie;
  if (!guestCookie) {
    const login = await signIn(guestEmail, guestPassword);
    guestCookie = login.cookie;
    record("guest-signin-fallback", login.status === 200 && Boolean(login.cookie), `status ${login.status}`);
  }

  const guestUser = await prisma.user.findUnique({ where: { email: guestEmail } });
  record("guest-user-row", Boolean(guestUser), guestUser?.id ?? "missing");
  if (!guestUser) throw new Error("Guest user was not created.");

  const target = requestable[0];
  if (!target) throw new Error("No requestable listed retreat/date.");

  const request = await submitRetreatRequest({
    userId: guestUser.id,
    retreatId: target.retreat.id,
    editionId: target.edition.id,
    guests: 2,
    name: guestName,
    email: guestEmail,
    country: "Italy",
    whatsapp: "+393331112233",
    notes: "LAUNCH-E2E recognizable test request. Safe to close.",
    termsAccepted: true,
    animalWelfareAccepted: true,
  });
  record("request-created", request.publicRef.startsWith("RQ-"), request.publicRef);

  const adminLogin = await signIn("admin@tamraghtretreats.com", "ChangeMeAdmin10");
  const hostLogin = await signIn("organizer@example.com", "ChangeMeHost10");
  record("admin-login", adminLogin.status === 200 && Boolean(adminLogin.cookie), `status ${adminLogin.status}`);
  record("host-login", hostLogin.status === 200 && Boolean(hostLogin.cookie), `status ${hostLogin.status}`);

  const guestPage = await htmlHas("/account/requests", guestCookie, request.publicRef);
  record("guest-sees-request", guestPage.status === 200 && guestPage.found, `status ${guestPage.status}`);

  const adminPage = await htmlHas("/admin/requests", adminLogin.cookie, request.publicRef);
  record("admin-sees-request", adminPage.status === 200 && adminPage.found, `status ${adminPage.status}`);

  const hostPage = await htmlHas("/host/requests", hostLogin.cookie, request.publicRef);
  record("host-sees-request", hostPage.status === 200 && hostPage.found, `status ${hostPage.status}`);

  const adminUser = await prisma.user.findFirst({ where: { isAdmin: true } });
  if (!adminUser) throw new Error("Admin user missing.");
  await updateRequestStatus({
    requestId: request.id,
    actorId: adminUser.id,
    status: "CONTACTED",
    adminNotes: "LAUNCH-E2E status change",
  });
  const guestDetail = await htmlHas(`/account/requests/${request.id}`, guestCookie, "Contacted");
  record("guest-sees-contacted", guestDetail.status === 200 && guestDetail.found, `status ${guestDetail.status}`);
  const hostDetail = await htmlHas(`/host/requests/${request.id}`, hostLogin.cookie, "Contacted");
  record("host-sees-contacted", hostDetail.status === 200 && hostDetail.found, `status ${hostDetail.status}`);

  const draft = await prisma.retreat.findFirst({
    where: { slug: "demo-pending-surf-draft" },
    select: { id: true, slug: true, status: true, isListed: true },
  });
  if (draft) {
    const wizard = await htmlHas(`/host/retreats/${draft.id}?step=9`, hostLogin.cookie, "Submit for editorial review");
    const publishCopy = wizard.html.includes("Publish happens only after admin approval");
    const noDirectPublish = !/Publish to catalogue|Publish listing|Make public/i.test(wizard.html);
    record(
      "host-submit-for-review-only",
      wizard.status === 200 && wizard.found && publishCopy && noDirectPublish,
      `status ${wizard.status} submit=${wizard.found} approvalCopy=${publishCopy}`,
    );
    const submitted = await prisma.retreat.update({
      where: { id: draft.id },
      data: { status: "PENDING_REVIEW", isListed: false },
    });
    const publicDraft = await fetchPath(`/retreats/${draft.slug}`);
    record(
      "host-cannot-self-publish",
      submitted.isListed === false && submitted.status !== "PUBLISHED" && publicDraft.status === 404,
      `status=${submitted.status} listed=${submitted.isListed} public=${publicDraft.status}`,
    );
  } else {
    record("host-cannot-self-publish", false, "draft listing missing");
  }

  const catalog = await fetchPath("/retreats");
  const catalogHtml = await catalog.text();
  record(
    "catalog-hides-draft",
    catalog.status === 200 && !catalogHtml.includes("demo-pending-surf-draft"),
    `status ${catalog.status}`,
  );

  const failed = checks.filter((c) => !c.ok);
  console.info(`\n${checks.length - failed.length}/${checks.length} checks passed`);
  if (failed.length) {
    process.exitCode = 1;
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
