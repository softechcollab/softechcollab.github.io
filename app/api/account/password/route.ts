import { getCurrentUser } from "@/lib/session";
import { changePassword, rateLimited, validatePassword } from "@/lib/server/auth";
import { fail, readJson, startSession } from "@/lib/server/routes";

// POST { current, password, confirm }: change the signed-in player's password
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return fail("Please sign in again.", 401);
  if (rateLimited(`password:${user.id}`, 10)) return fail("Too many attempts. Try again in a few minutes.", 429);
  const body = await readJson(req);
  if (!body) return fail("Invalid request.");

  const current = typeof body.current === "string" ? body.current : "";
  const password = typeof body.password === "string" ? body.password : "";
  const confirm = typeof body.confirm === "string" ? body.confirm : "";
  if (!current) return fail("Enter your current password.");
  const problem = validatePassword(password) || (password !== confirm ? "The two new passwords don't match." : null);
  if (problem) return fail(problem);
  if (password === current) return fail("The new password must be different from the current one.");

  if (!(await changePassword(user.id, current, password))) return fail("Your current password is wrong.", 403);
  await startSession(user.id); // other devices are signed out; this one stays signed in
  return Response.json({ ok: true });
}
