import { getCurrentUser } from "@/lib/session";
import { rateLimited } from "@/lib/server/auth";
import { parseAvatar, saveAvatar } from "@/lib/server/avatar";
import { fail, readJson } from "@/lib/server/routes";

// POST { avatar: "data:image/jpeg;base64,..." }: replace the signed-in player's profile photo
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return fail("Please sign in again.", 401);
  if (rateLimited(`avatar:${user.id}`, 20)) return fail("Too many changes. Try again in a few minutes.", 429);
  const body = await readJson(req);
  if (!body) return fail("Invalid request.");
  const avatar = parseAvatar(body.avatar);
  if (typeof avatar === "string") return fail(avatar);
  await saveAvatar(user.id, avatar);
  return Response.json({ ok: true });
}
