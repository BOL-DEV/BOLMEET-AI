import { auth, currentUser } from "@clerk/nextjs/server";

export type UserRole = "ADMIN" | "MEMBER" | "GUEST";

/**
 * Retrieves the current authenticated user's metadata role.
 * Fallback to MEMBER if no metadata role exists, or GUEST if not logged in.
 */
export async function getUserRole(): Promise<UserRole> {
  const { userId } = await auth();
  
  if (!userId) {
    return "GUEST";
  }

  const user = await currentUser();
  const publicMetadata = user?.publicMetadata as Record<string, any> | undefined;
  
  const role = publicMetadata?.role as string | undefined;

  if (role === "ADMIN" || role === "MEMBER") {
    return role;
  }

  return "MEMBER";
}

/**
 * Checks if the current user has ADMIN privileges.
 */
export async function isAdmin(): Promise<boolean> {
  const role = await getUserRole();
  return role === "ADMIN";
}

/**
 * Checks if the current user has MEMBER privileges.
 */
export async function isMember(): Promise<boolean> {
  const role = await getUserRole();
  return role === "MEMBER" || role === "ADMIN";
}

/**
 * Validates if the current session is a guest user (unauthenticated).
 */
export async function isGuestSession(): Promise<boolean> {
  const { userId } = await auth();
  return !userId;
}
