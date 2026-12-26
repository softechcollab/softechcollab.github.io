// Ranking and public profiles. Points: every online win +1, every loss -1.
import { all, one } from "./db.ts";
import { ageFrom, isOwner } from "./auth.ts";

export interface RankRow {
  rank: number;
  username: string;
  country: string | null;
  wins: number;
  losses: number;
  points: number;
}

export interface Profile extends RankRow {
  age: number | null;
  createdAt: number;
  isAdmin: boolean;
}

// ties: more wins first, then name
const RANKED = `
  SELECT id, username, country, wins, losses, (wins - losses) AS points, birth_date, created_at, is_admin,
         ROW_NUMBER() OVER (ORDER BY (wins - losses) DESC, wins DESC, username COLLATE NOCASE) AS rank
  FROM users WHERE banned = 0`;

type Raw = RankRow & { id: number; birth_date: string | null; created_at: number; is_admin: number };
const toRow = (r: Raw): RankRow => ({
  rank: Number(r.rank), username: r.username, country: r.country,
  wins: Number(r.wins), losses: Number(r.losses), points: Number(r.points),
});

export async function ranking(limit = 1000): Promise<RankRow[]> {
  return (await all<Raw>(`${RANKED} ORDER BY rank LIMIT ?`, [limit])).map(toRow);
}

export async function profile(username: string): Promise<Profile | null> {
  const r = await one<Raw>(`SELECT * FROM (${RANKED}) WHERE username = ? COLLATE NOCASE`, [username]);
  if (!r) return null;
  return {
    ...toRow(r),
    age: r.birth_date ? ageFrom(r.birth_date) : null,
    createdAt: Number(r.created_at),
    isAdmin: Number(r.is_admin) === 1 || isOwner(r.username),
  };
}

/** "+3", "0", "-2" */
export const pointsLabel = (p: number) => (p > 0 ? `+${p}` : String(p));
