import { cookies } from "next/headers";
import { SESSION_COOKIE, createSession } from "./auth.ts";

/** reads a JSON body; only accepts application/json so other sites can't post plain forms here */
export async function readJson(req: Request): Promise<Record<string, unknown> | null> {
  if (!(req.headers.get("content-type") || "").includes("application/json")) return null;
  try {
    const body = await req.json();
    return body && typeof body === "object" ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export function clientIp(req: Request): string {
  return (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "local";
}

export async function startSession(userId: number): Promise<void> {
  const { token, expires } = await createSession(userId);
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires,
  });
}

export const fail = (message: string, status = 400) => Response.json({ ok: false, error: message }, { status });
