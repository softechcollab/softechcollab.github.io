import { all, one, run } from "./db.ts";
import { ageFrom, isOwner, type UserRow } from "./auth.ts";

export interface LiveStats { connected: number; playing: number; waiting: number; queue: number }

export interface AdminUser {
  id: number;
  username: string;
  email: string | null;
  country: string | null;
  age: number | null;
  wins: number;
  losses: number;
  isAdmin: boolean;
  owner: boolean;
  banned: boolean;
  createdAt: number;
}

export interface AdminMatch {
  id: number;
  winner: string | null;
  loser: string | null;
  reason: string;
  endedAt: number;
}

const live = globalThis as unknown as {
  __stackfallLive?: () => LiveStats;
  __stackfallKick?: (userId: number) => void;
};

/** numbers from the WebSocket server (only available when running through server.ts) */
export function liveStats(): LiveStats | null {
  return live.__stackfallLive ? live.__stackfallLive() : null;
}

export async function totals() {
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const r = await one<Record<string, number>>(
    `SELECT
       (SELECT COUNT(*) FROM users) users,
       (SELECT COUNT(*) FROM users WHERE created_at > ?) newThisWeek,
       (SELECT COUNT(*) FROM users WHERE banned = 1) banned,
       (SELECT COUNT(*) FROM matches) matches,
       (SELECT COUNT(*) FROM matches WHERE ended_at > ?) matchesThisWeek`,
    [weekAgo, weekAgo],
  );
  const n = (k: string) => Number(r?.[k] ?? 0);
  return {
    users: n("users"),
    newThisWeek: n("newThisWeek"),
    banned: n("banned"),
    matches: n("matches"),
    matchesThisWeek: n("matchesThisWeek"),
  };
}

export async function listUsers(query = "", limit = 200): Promise<AdminUser[]> {
  const q = `%${query.trim()}%`;
  const rows = await all<UserRow>(
    `SELECT * FROM users
     WHERE username LIKE ? OR IFNULL(email, '') LIKE ? OR IFNULL(country, '') LIKE ?
     ORDER BY created_at DESC LIMIT ?`,
    [q, q, q, limit],
  );
  return rows.map(r => ({
    id: r.id,
    username: r.username,
    email: r.email,
    country: r.country,
    age: r.birth_date ? ageFrom(r.birth_date) : null,
    wins: r.wins,
    losses: r.losses,
    isAdmin: r.is_admin === 1 || isOwner(r.username),
    owner: isOwner(r.username),
    banned: r.banned === 1,
    createdAt: r.created_at,
  }));
}

export async function recentMatches(limit = 25): Promise<AdminMatch[]> {
  return all<AdminMatch>(
    `SELECT m.id, w.username winner, l.username loser, m.reason, m.ended_at endedAt
     FROM matches m LEFT JOIN users w ON w.id = m.winner_id LEFT JOIN users l ON l.id = m.loser_id
     ORDER BY m.ended_at DESC LIMIT ?`,
    [limit],
  );
}

export type AdminAction = "ban" | "unban" | "make-admin" | "remove-admin" | "delete";

export async function applyAdminAction(userId: number, action: AdminAction): Promise<boolean | "owner"> {
  const target = await one<{ username: string }>("SELECT username FROM users WHERE id = ?", [userId]);
  if (!target) return false;
  if (isOwner(target.username) && action !== "make-admin") return "owner";
  switch (action) {
    case "ban":
      await run("UPDATE users SET banned = 1 WHERE id = ?", [userId]);
      await run("DELETE FROM sessions WHERE user_id = ?", [userId]);
      live.__stackfallKick?.(userId);
      break;
    case "unban":
      await run("UPDATE users SET banned = 0 WHERE id = ?", [userId]);
      break;
    case "make-admin":
      await run("UPDATE users SET is_admin = 1 WHERE id = ?", [userId]);
      break;
    case "remove-admin":
      await run("UPDATE users SET is_admin = 0 WHERE id = ?", [userId]);
      break;
    case "delete":
      live.__stackfallKick?.(userId);
      await run("DELETE FROM sessions WHERE user_id = ?", [userId]);
      await run("UPDATE matches SET winner_id = NULL WHERE winner_id = ?", [userId]);
      await run("UPDATE matches SET loser_id = NULL WHERE loser_id = ?", [userId]);
      await run("DELETE FROM chat_messages WHERE user_id = ?", [userId]);
      await run("DELETE FROM avatars WHERE user_id = ?", [userId]);
      await run("DELETE FROM dm_messages WHERE from_id = ? OR to_id = ?", [userId, userId]);
      await run("DELETE FROM users WHERE id = ?", [userId]);
      break;
  }
  return true;
}
