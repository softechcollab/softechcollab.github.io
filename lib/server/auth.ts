// Accounts and sessions. Shared by Next.js route handlers and the WebSocket server.
// Keep it runnable by plain Node (no enums or parameter properties; `import type` for types).
import { randomBytes, scrypt, timingSafeEqual, createHash } from "node:crypto";
import { all, one, run } from "./db.ts";
import { isCountryCode } from "../countries.ts";

export const SESSION_COOKIE = "sf_session";
export const SESSION_DAYS = 30;
const SESSION_MS = SESSION_DAYS * 24 * 60 * 60 * 1000;
export const MIN_AGE = 13;

export interface User {
  id: number;
  username: string;
  email: string | null;
  country: string | null;
  wins: number;
  losses: number;
  isAdmin: boolean;
}

/* ---------- validation ---------- */

export function validateUsername(name: unknown): string | null {
  if (typeof name !== "string" || !name) return "Enter a username.";
  if (!/^[A-Za-z0-9_]{3,20}$/.test(name)) return "Username must be 3–20 letters, numbers or _.";
  return null;
}

export function validateEmail(email: unknown): string | null {
  if (typeof email !== "string" || !email) return "Enter your email address.";
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return "Enter a valid email address.";
  return null;
}

export function validateCountry(country: unknown): string | null {
  return isCountryCode(country) ? null : "Choose your country.";
}

/** age in whole years on today's date, or null if the date is not a real past date */
export function ageFrom(birthDate: string, now = new Date()): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDate);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) return null;
  if (date.getTime() > now.getTime()) return null;
  let age = now.getUTCFullYear() - y;
  if (now.getUTCMonth() + 1 < mo || (now.getUTCMonth() + 1 === mo && now.getUTCDate() < d)) age--;
  return age;
}

export function validateBirthDate(birthDate: unknown): string | null {
  if (typeof birthDate !== "string" || !birthDate) return "Enter your date of birth.";
  const age = ageFrom(birthDate);
  if (age === null || age > 120) return "Enter a valid date of birth.";
  if (age < MIN_AGE) return `You must be at least ${MIN_AGE} years old to create an account.`;
  return null;
}

export function validatePassword(pw: unknown): string | null {
  if (typeof pw !== "string" || pw.length < 8) return "Password must be at least 8 characters.";
  if (pw.length > 200) return "Password is too long.";
  return null;
}

/* ---------- passwords (scrypt, built into Node) ---------- */

function scryptAsync(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, 64, { N: 16384, r: 8, p: 1 }, (err, key) => (err ? reject(err) : resolve(key)));
  });
}

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scryptAsync(password, salt);
  return `scrypt$${salt.toString("base64")}$${key.toString("base64")}`;
}

async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [algo, saltB64, keyB64] = stored.split("$");
  if (algo !== "scrypt" || !saltB64 || !keyB64) return false;
  const expected = Buffer.from(keyB64, "base64");
  const actual = await scryptAsync(password, Buffer.from(saltB64, "base64"));
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

// Used when the account does not exist, so a failed sign-in takes the same time either way.
const DUMMY_HASH = `scrypt$${randomBytes(16).toString("base64")}$${randomBytes(64).toString("base64")}`;

/* ---------- users ---------- */

export interface UserRow {
  id: number;
  username: string;
  email: string | null;
  country: string | null;
  birth_date: string | null;
  password_hash: string;
  wins: number;
  losses: number;
  is_admin: number;
  banned: number;
  created_at: number;
}

/** Usernames listed in ADMIN_USERNAMES (comma-separated) are always admins. */
export function isOwner(username: string): boolean {
  const owners = (process.env.ADMIN_USERNAMES ?? "")
    .split(",")
    .map(s => s.trim().toLowerCase())
    .filter(Boolean);
  return owners.includes(username.toLowerCase());
}

export const toUser = (r: UserRow): User => ({
  id: r.id,
  username: r.username,
  email: r.email,
  country: r.country,
  wins: r.wins,
  losses: r.losses,
  isAdmin: r.is_admin === 1 || isOwner(r.username),
});

export interface NewUser {
  username: string;
  email: string;
  country: string;
  birthDate: string;
  password: string;
}

export async function createUser(u: NewUser): Promise<User | "username" | "email"> {
  if (await one("SELECT 1 FROM users WHERE username = ?", [u.username])) return "username";
  if (await one("SELECT 1 FROM users WHERE email = ? COLLATE NOCASE", [u.email])) return "email";
  const hash = await hashPassword(u.password);
  try {
    const info = await run(
      "INSERT INTO users (username, email, country, birth_date, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?)",
      [u.username, u.email, u.country, u.birthDate, hash, Date.now()],
    );
    return {
      id: Number(info.lastInsertRowid), username: u.username, email: u.email, country: u.country,
      wins: 0, losses: 0, isAdmin: false,
    };
  } catch {
    return "username"; // lost a race with another sign-up for the same name or email
  }
}

/** login is a username or an email address */
export async function checkCredentials(login: string, password: string): Promise<User | "banned" | null> {
  const row = await one<UserRow>("SELECT * FROM users WHERE username = ? OR email = ? COLLATE NOCASE", [login, login]);
  const ok = await verifyPassword(password, row ? row.password_hash : DUMMY_HASH);
  if (!row || !ok) return null;
  return row.banned ? "banned" : toUser(row);
}

/** checks the current password, then sets a new one and signs out every device (the caller starts a fresh session) */
export async function changePassword(userId: number, current: string, next: string): Promise<boolean> {
  const row = await one<{ password_hash: string }>("SELECT password_hash FROM users WHERE id = ?", [userId]);
  if (!row || !(await verifyPassword(current, row.password_hash))) return false;
  await run("UPDATE users SET password_hash = ? WHERE id = ?", [await hashPassword(next), userId]);
  await run("DELETE FROM sessions WHERE user_id = ?", [userId]);
  return true;
}

/* ---------- sessions ---------- */

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export async function createSession(userId: number): Promise<{ token: string; expires: Date }> {
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + SESSION_MS);
  await run("DELETE FROM sessions WHERE expires_at < ?", [Date.now()]);
  await run("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)", [
    hashToken(token),
    userId,
    expires.getTime(),
  ]);
  return { token, expires };
}

export async function getUserBySession(token: string | undefined | null): Promise<User | null> {
  if (!token) return null;
  const row = await one<UserRow>(
    `SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > ? AND u.banned = 0`,
    [hashToken(token), Date.now()],
  );
  return row ? toUser(row) : null;
}

export async function deleteSession(token: string | undefined | null): Promise<void> {
  if (!token) return;
  await run("DELETE FROM sessions WHERE token_hash = ?", [hashToken(token)]);
}

/** reads one cookie from a raw Cookie header (used by the WebSocket server) */
export function readCookie(header: string | undefined, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i < 0) continue;
    if (part.slice(0, i).trim() === name) {
      try {
        return decodeURIComponent(part.slice(i + 1).trim());
      } catch {
        return null;
      }
    }
  }
  return null;
}

/* ---------- online results ---------- */

export async function recordResult(winnerId: number, loserId: number, reason: string): Promise<void> {
  await run("UPDATE users SET wins = wins + 1 WHERE id = ?", [winnerId]);
  await run("UPDATE users SET losses = losses + 1 WHERE id = ?", [loserId]);
  await run("INSERT INTO matches (winner_id, loser_id, reason, ended_at) VALUES (?, ?, ?, ?)", [
    winnerId,
    loserId,
    reason,
    Date.now(),
  ]);
}

export async function leaderboard(limit = 10): Promise<User[]> {
  const rows = await all<UserRow>(
    "SELECT * FROM users WHERE wins + losses > 0 AND banned = 0 ORDER BY wins DESC, losses ASC, id ASC LIMIT ?",
    [limit],
  );
  return rows.map(toUser);
}

/* ---------- simple in-memory rate limit for sign-in / sign-up ---------- */

const attempts = new Map<string, { count: number; reset: number }>();

/** true if this key has made too many attempts in the last 10 minutes */
export function rateLimited(key: string, max = 10): boolean {
  const now = Date.now();
  const entry = attempts.get(key);
  if (!entry || entry.reset < now) {
    attempts.set(key, { count: 1, reset: now + 10 * 60 * 1000 });
    return false;
  }
  entry.count++;
  return entry.count > max;
}
