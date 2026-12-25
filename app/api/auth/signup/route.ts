import {
  createUser, rateLimited, validateBirthDate, validateCountry, validateEmail, validatePassword, validateUsername,
} from "@/lib/server/auth";
import { clientIp, fail, readJson, startSession } from "@/lib/server/routes";
import { parseAvatar, saveAvatar } from "@/lib/server/avatar";

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

export async function POST(req: Request) {
  const body = await readJson(req);
  if (!body) return fail("Invalid request.");
  if (rateLimited(`signup:${clientIp(req)}`, 20)) return fail("Too many attempts. Try again in a few minutes.", 429);

  const username = str(body.username);
  const email = str(body.email).toLowerCase();
  const country = str(body.country);
  const birthDate = str(body.birthDate);
  const password = typeof body.password === "string" ? body.password : "";
  const confirm = typeof body.confirm === "string" ? body.confirm : "";

  const problem =
    validateUsername(username) ||
    validateEmail(email) ||
    validateCountry(country) ||
    validateBirthDate(birthDate) ||
    validatePassword(password) ||
    (password !== confirm ? "The two passwords don't match." : null);
  if (problem) return fail(problem);
  const avatar = parseAvatar(body.avatar);
  if (typeof avatar === "string") return fail(avatar);

  const user = await createUser({ username, email, country, birthDate, password });
  if (user === "username") return fail("That username is already taken.", 409);
  if (user === "email") return fail("An account with that email already exists. Try signing in.", 409);

  await saveAvatar(user.id, avatar);
  await startSession(user.id);
  return Response.json({ ok: true, user: { username: user.username } });
}
