import { getCurrentUser } from "@/lib/session";
import { applyAdminAction, type AdminAction } from "@/lib/server/admin";
import { fail, readJson } from "@/lib/server/routes";

const ACTIONS: AdminAction[] = ["ban", "unban", "make-admin", "remove-admin", "delete"];

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const admin = await getCurrentUser();
  if (!admin?.isAdmin) return fail("Not allowed.", 403);

  const { id } = await ctx.params;
  const userId = Number(id);
  const body = await readJson(req);
  const action = body?.action as AdminAction;
  if (!Number.isInteger(userId) || !ACTIONS.includes(action)) return fail("Invalid request.");
  if (userId === admin.id && action !== "make-admin") return fail("You can't do that to your own account.");

  const result = await applyAdminAction(userId, action);
  if (result === "owner") return fail("This account is a site owner (ADMIN_USERNAMES) and can't be changed here.", 403);
  if (!result) return fail("User not found.", 404);
  return Response.json({ ok: true });
}
