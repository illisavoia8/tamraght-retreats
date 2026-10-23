import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function getServerSession() {
  return auth.api.getSession({
    headers: await headers(),
  });
}

export async function requireSession() {
  const session = await getServerSession();
  if (!session) {
    return null;
  }
  if (session.user.status === "SUSPENDED") {
    return null;
  }
  return session;
}

export async function requireAdmin() {
  const session = await requireSession();
  if (!session?.user.isAdmin) {
    return null;
  }
  return session;
}

export async function getOrganizerForUser(userId: string) {
  return prisma.organizerProfile.findUnique({
    where: { userId },
    include: { application: true, legalProfile: true, payoutProfile: true },
  });
}

export async function requireApprovedOrganizer() {
  const session = await requireSession();
  if (!session) {
    return null;
  }
  const organizer = await prisma.organizerProfile.findUnique({
    where: { userId: session.user.id },
  });
  if (!organizer || organizer.status !== "APPROVED") {
    return null;
  }
  return { session, organizer };
}
