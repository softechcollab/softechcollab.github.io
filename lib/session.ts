import { cookies } from "next/headers";
import { SESSION_COOKIE, getUserBySession, type User } from "@/lib/server/auth";

/** the signed-in user for this request, or null (Server Components and route handlers) */
export async function getCurrentUser(): Promise<User | null> {
  const store = await cookies();
  return getUserBySession(store.get(SESSION_COOKIE)?.value);
}
