import { getCurrentUser } from "@/lib/session";
import { createNews, validateNews } from "@/lib/server/news";
import { fail, readJson } from "@/lib/server/routes";

// POST { title, body }: an admin publishes news (players online are told straight away)
export async function POST(req: Request) {
  const admin = await getCurrentUser();
  if (!admin?.isAdmin) return fail("Not allowed.", 403);
  const body = await readJson(req);
  if (!body) return fail("Invalid request.");
  const v = validateNews(body.title, body.body);
  if (typeof v === "string") return fail(v);
  const id = await createNews(v.title, v.body, admin.username);
  return Response.json({ ok: true, id });
}
