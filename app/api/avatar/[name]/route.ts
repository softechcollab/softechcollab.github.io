import { avatarFor } from "@/lib/server/avatar";

// GET /api/avatar/<username>: the player's profile photo (404 if they have none).
// Browsers keep a copy but check back each time (304 if unchanged), so a new photo shows up straight away.
export async function GET(req: Request, ctx: { params: Promise<{ name: string }> }) {
  const { name } = await ctx.params;
  const a = await avatarFor(decodeURIComponent(name).slice(0, 40));
  if (!a) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-cache" } });

  const modified = new Date(Math.floor(a.updated / 1000) * 1000).toUTCString();
  const headers = { "Cache-Control": "no-cache", "Last-Modified": modified };
  const since = req.headers.get("if-modified-since");
  if (since && Date.parse(since) >= Date.parse(modified)) return new Response(null, { status: 304, headers });

  return new Response(new Uint8Array(a.bytes), {
    headers: {
      ...headers,
      "Content-Type": a.mime,
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'",
    },
  });
}
