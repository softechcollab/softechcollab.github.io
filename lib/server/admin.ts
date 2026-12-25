import { getDb } from "./db.ts";
import { ageFrom, type UserRow } from "./auth.ts";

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

export function totals() {
  const db = getDb();
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const n = (sql: string, ...args: (number | string)[]) =>
    Number((db.prepare(sql).get(...args) as { n: number }).n);
  return {
    users: n("SELECT COUNT(*) n FROM users"),
    newThisWeek: n("SELECT COUNT(*) n FROM users WHERE created_at > ?", weekAgo),
    banned: n("SELECT COUNT(*) n FROM users WHERE banned = 1"),
    matches: n("SELECT COUNT(*) n FROM matches"),
    matchesThisWeek: n("SELECT COUNT(*) n FROM matches WHERE ended_at > ?", weekAgo),
  };
}

export function listUsers(query = "", limit = 200): AdminUser[] {
  const q = `%${query.trim()}%`;
  const rows = getDb()
    .prepare(
      `SELECT * FROM users
       WHERE username LIKE ? OR IFNULL(email, '') LIKE ? OR IFNULL(country, '') LIKE ?
       ORDER BY created_at DESC LIMIT ?`,
    )
    .all(q, q, q, limit) as unknown as UserRow[];
  return rows.map(r => ({
    id: r.id,
    username: r.username,
    email: r.email,
    country: r.country,
    age: r.birth_date ? ageFrom(r.birth_date) : null,
    wins: r.wins,
    losses: r.losses,
    isAdmin: r.is_admin === 1,
    banned: r.banned === 1,
    createdAt: r.created_at,
  }));
}

export function recentMatches(limit = 25): AdminMatch[] {
  return getDb()
    .prepare(
      `SELECT m.id, w.username winner, l.username loser, m.reason, m.ended_at endedAt
       FROM matches m LEFT JOIN users w ON w.id = m.winner_id LEFT JOIN users l ON l.id = m.loser_id
       ORDER BY m.ended_at DESC LIMIT ?`,
    )
    .all(limit) as unknown as AdminMatch[];
}

export type AdminAction = "ban" | "unban" | "make-admin" | "remove-admin" | "delete";

export function applyAdminAction(userId: number, action: AdminAction): boolean {
  const db = getDb();
  const exists = db.prepare("SELECT 1 FROM users WHERE id = ?").get(userId);
  if (!exists) return false;
  switch (action) {
    case "ban":
      db.prepare("UPDATE users SET banned = 1 WHERE id = ?").run(userId);
      db.prepare("DELETE FROM sessions WHERE user_id = ?").run(userId);
      live.__stackfallKick?.(userId);
      break;
    case "unban":
      db.prepare("UPDATE users SET banned = 0 WHERE id = ?").run(userId);
      break;
    case "make-admin":
      db.prepare("UPDATE users SET is_admin = 1 WHERE id = ?").run(userId);
      break;
    case "remove-admin":
      db.prepare("UPDATE users SET is_admin = 0 WHERE id = ?").run(userId);
      break;
    case "delete":
      live.__stackfallKick?.(userId);
      db.prepare("DELETE FROM users WHERE id = ?").run(userId); // sessions go with it
      break;
  }
  return true;
}
