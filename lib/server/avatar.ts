// Profile photos. The browser crops and shrinks the photo before upload (components/AuthForm.tsx);
// the server checks it really is a small JPEG, PNG or WebP image and keeps it in the database.
import { one, run } from "./db.ts";

const MAX_BYTES = 200 * 1024;
const DATA_URL = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/;

export interface Avatar { mime: string; data: string }

function looksLike(mime: string, b: Buffer): boolean {
  if (mime === "image/jpeg") return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  if (mime === "image/png") return b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (mime === "image/webp") return b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP";
  return false;
}

/** checks an uploaded data URL; returns the avatar or an error message */
export function parseAvatar(value: unknown): Avatar | string {
  if (typeof value !== "string" || !value) return "Please add a profile photo.";
  if (value.length > MAX_BYTES * 1.4) return "That photo is too large. Please choose another one.";
  const m = DATA_URL.exec(value);
  if (!m) return "The photo must be a JPEG, PNG or WebP image.";
  const bytes = Buffer.from(m[2], "base64");
  if (!bytes.length || bytes.length > MAX_BYTES) return "That photo is too large. Please choose another one.";
  if (!looksLike(m[1], bytes)) return "That file doesn't look like an image.";
  return { mime: m[1], data: m[2] };
}

export async function saveAvatar(userId: number, a: Avatar): Promise<void> {
  await run(
    `INSERT INTO avatars (user_id, mime, data, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET mime = excluded.mime, data = excluded.data, updated_at = excluded.updated_at`,
    [userId, a.mime, a.data, Date.now()],
  );
}

export async function avatarFor(username: string): Promise<{ mime: string; bytes: Buffer; updated: number } | null> {
  const row = await one<{ mime: string; data: string; updated_at: number }>(
    `SELECT a.mime, a.data, a.updated_at FROM avatars a JOIN users u ON u.id = a.user_id
     WHERE u.username = ? AND u.banned = 0`,
    [username],
  );
  return row ? { mime: row.mime, bytes: Buffer.from(row.data, "base64"), updated: row.updated_at } : null;
}
