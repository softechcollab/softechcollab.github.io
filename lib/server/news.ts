// News posts written by admins (admin page) and shown to everyone at /news.
import { all, one, run } from "./db.ts";

export const TITLE_MAX = 120;
export const BODY_MAX = 10_000;

export interface NewsPost {
  id: number;
  title: string;
  body: string;
  author: string;
  createdAt: number;
  updatedAt: number;
}

type Row = { id: number; title: string; body: string; author: string; created_at: number; updated_at: number };
const toPost = (r: Row): NewsPost => ({
  id: r.id, title: r.title, body: r.body, author: r.author, createdAt: r.created_at, updatedAt: r.updated_at,
});

/** live players get a notice when news is published (set by server/chat.ts, same process) */
const live = globalThis as unknown as { __stackfallNews?: (n: { id: number; title: string }) => void };

export function validateNews(title: unknown, body: unknown): { title: string; body: string } | string {
  const t = typeof title === "string" ? title.replace(/\s+/g, " ").trim() : "";
  const b = typeof body === "string" ? body.replace(/\r\n/g, "\n").trim() : "";
  if (t.length < 3) return "Give the news a title (at least 3 characters).";
  if (t.length > TITLE_MAX) return `Titles can be up to ${TITLE_MAX} characters.`;
  if (!b) return "Write the news text.";
  if (b.length > BODY_MAX) return `The text can be up to ${BODY_MAX.toLocaleString("en-US")} characters.`;
  return { title: t, body: b };
}

export async function listNews(limit = 50): Promise<NewsPost[]> {
  return (await all<Row>("SELECT * FROM news ORDER BY created_at DESC, id DESC LIMIT ?", [limit])).map(toPost);
}

export async function getNews(id: number): Promise<NewsPost | null> {
  if (!Number.isInteger(id) || id < 1) return null;
  const r = await one<Row>("SELECT * FROM news WHERE id = ?", [id]);
  return r ? toPost(r) : null;
}

export async function createNews(title: string, body: string, author: string): Promise<number> {
  const now = Date.now();
  const res = await run("INSERT INTO news (title, body, author, created_at, updated_at) VALUES (?, ?, ?, ?, ?)", [title, body, author, now, now]);
  const id = Number(res.lastInsertRowid);
  live.__stackfallNews?.({ id, title });
  return id;
}

export async function updateNews(id: number, title: string, body: string): Promise<boolean> {
  const res = await run("UPDATE news SET title = ?, body = ?, updated_at = ? WHERE id = ?", [title, body, Date.now(), id]);
  return res.rowsAffected > 0;
}

export async function deleteNews(id: number): Promise<boolean> {
  const res = await run("DELETE FROM news WHERE id = ?", [id]);
  return res.rowsAffected > 0;
}

/** first part of the text, for the list */
export function excerpt(body: string, max = 180): string {
  const flat = body.replace(/\s+/g, " ").trim();
  return flat.length <= max ? flat : flat.slice(0, max).replace(/\s+\S*$/, "") + "…";
}
