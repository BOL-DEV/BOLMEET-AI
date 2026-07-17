import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";

export type UserRole = "ADMIN" | "MEMBER" | "GUEST";

/**
 * Get the current server-side session.
 */
export async function getServerSession() {
  return await auth();
}

/**
 * Get the current authenticated user's db record.
 * Returns null if not authenticated.
 */
export async function getSessionUser() {
  const session = await auth();
  if (!session?.user?.id) return null;

  return await prisma.user.findUnique({
    where: { id: session.user.id },
  });
}

/**
 * Require authentication — redirect to /login if not signed in.
 */
export async function requireAuth() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }
  return session;
}

/**
 * Get the current user's role in a specific organization.
 */
export async function getUserOrgRole(
  userId: string,
  organizationId: string
): Promise<UserRole> {
  const membership = await prisma.membership.findUnique({
    where: {
      userId_organizationId: { userId, organizationId },
    },
  });

  if (!membership) return "GUEST";
  return membership.role as UserRole;
}

/**
 * Get the current user's primary organization.
 */
export async function getUserPrimaryOrg(userId: string) {
  const membership = await prisma.membership.findFirst({
    where: { userId },
    include: { organization: true },
    orderBy: { organization: { createdAt: "asc" } },
  });

  return membership?.organization ?? null;
}

/**
 * Checks if the session user is an admin of the given org.
 */
export async function isOrgAdmin(
  userId: string,
  organizationId: string
): Promise<boolean> {
  const role = await getUserOrgRole(userId, organizationId);
  return role === "ADMIN";
}

/**
 * Checks whether the current session user has no organization (needs onboarding).
 */
export async function needsOnboarding(userId: string): Promise<boolean> {
  const count = await prisma.membership.count({ where: { userId } });
  return count === 0;
}
