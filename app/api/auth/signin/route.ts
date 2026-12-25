import { checkCredentials, rateLimited } from "@/lib/server/auth";
import { clientIp, fail, readJson, startSession } from "@/lib/server/routes";

export async function POST(req: Request) {
  const body = await readJson(req);
  if (!body) return fail("Invalid request.");
  const login = typeof body.login === "string" ? body.login.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!login || !password) return fail("Enter your username or email, and your password.");
  if (rateLimited(`signin:${clientIp(req)}:${login.toLowerCase()}`)) {
    return fail("Too many attempts. Try again in a few minutes.", 429);
  }

  const user = await checkCredentials(login, password);
  if (user === "banned") return fail("This account has been suspended.", 403);
  if (!user) return fail("Wrong username, email or password.", 401);

  await startSession(user.id);
  return Response.json({ ok: true, user: { username: user.username } });
}
