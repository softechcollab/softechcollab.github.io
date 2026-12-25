import { cookies } from "next/headers";
import { SESSION_COOKIE, deleteSession } from "@/lib/server/auth";

export async function POST() {
  const store = await cookies();
  await deleteSession(store.get(SESSION_COOKIE)?.value);
  store.delete(SESSION_COOKIE);
  return Response.json({ ok: true });
}
