import { getCurrentUser } from "@/lib/session";
import { deleteNews, updateNews, validateNews } from "@/lib/server/news";
import { fail, readJson } from "@/lib/server/routes";

async function target(ctx: { params: Promise<{ id: string }> }) {
  const admin = await getCurrentUser();
  if (!admin?.isAdmin) return { error: fail("Not allowed.", 403) };
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id) || id < 1) return { error: fail("Invalid request.") };
  return { id };
}

// PUT { title, body }: edit a news post
export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const t = await target(ctx);
  if ("error" in t) return t.error;
  const body = await readJson(req);
  if (!body) return fail("Invalid request.");
  const v = validateNews(body.title, body.body);
  if (typeof v === "string") return fail(v);
  if (!(await updateNews(t.id, v.title, v.body))) return fail("News not found.", 404);
  return Response.json({ ok: true });
}

// DELETE: remove a news post
export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const t = await target(ctx);
  if ("error" in t) return t.error;
  if (!(await deleteNews(t.id))) return fail("News not found.", 404);
  return Response.json({ ok: true });
}
