// Database: libSQL (SQLite-compatible).
//  - On the server: a Turso database (free), set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN.
//  - On your computer: a local file, data/stackfall.db (or $DATA_DIR/stackfall.db).
// Used by both the Next.js route handlers and the WebSocket server, so this file
// must stay plain TypeScript that Node can run directly (no enums, `import type` for types).
import { createClient } from "@libsql/client";
import type { Client, InArgs, Row } from "@libsql/client";
import { mkdirSync } from "node:fs";
import path from "node:path";

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    username      TEXT NOT NULL UNIQUE COLLATE NOCASE,
    email         TEXT,
    country       TEXT,
    birth_date    TEXT,
    password_hash TEXT NOT NULL,
    wins          INTEGER NOT NULL DEFAULT 0,
    losses        INTEGER NOT NULL DEFAULT 0,
    is_admin      INTEGER NOT NULL DEFAULT 0,
    banned        INTEGER NOT NULL DEFAULT 0,
    created_at    INTEGER NOT NULL
  );
  CREATE UNIQUE INDEX IF NOT EXISTS users_email ON users(email COLLATE NOCASE) WHERE email IS NOT NULL;

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id    INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);

  CREATE TABLE IF NOT EXISTS matches (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    winner_id INTEGER,
    loser_id  INTEGER,
    reason    TEXT NOT NULL,
    ended_at  INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS matches_ended ON matches(ended_at);

  CREATE TABLE IF NOT EXISTS chat_messages (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    INTEGER,
    username   TEXT NOT NULL,
    country    TEXT,
    body       TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS chat_user ON chat_messages(user_id);

  CREATE TABLE IF NOT EXISTS dm_messages (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    from_id    INTEGER NOT NULL,
    to_id      INTEGER NOT NULL,
    body       TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    read_at    INTEGER
  );
  CREATE INDEX IF NOT EXISTS dm_from ON dm_messages(from_id, to_id);
  CREATE INDEX IF NOT EXISTS dm_to ON dm_messages(to_id, read_at);

  CREATE TABLE IF NOT EXISTS news (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    title      TEXT NOT NULL,
    body       TEXT NOT NULL,
    author     TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS news_created ON news(created_at);

  CREATE TABLE IF NOT EXISTS avatars (
    user_id    INTEGER PRIMARY KEY,
    mime       TEXT NOT NULL,
    data       TEXT NOT NULL,          -- base64
    updated_at INTEGER NOT NULL
  );
`;

function makeClient(): Client {
  const remote = process.env.TURSO_DATABASE_URL;
  if (remote) return createClient({ url: remote, authToken: process.env.TURSO_AUTH_TOKEN });
  const dir = process.env.DATA_DIR || path.join(process.cwd(), "data");
  mkdirSync(dir, { recursive: true });
  return createClient({ url: "file:" + path.join(dir, "stackfall.db").replace(/\\/g, "/") });
}

async function init(client: Client): Promise<Client> {
  if (!process.env.TURSO_DATABASE_URL) await client.execute("PRAGMA journal_mode = WAL");
  await client.executeMultiple(SCHEMA);
  return client;
}

const g = globalThis as unknown as { __stackfallDb?: Promise<Client> };

/** the ready-to-use database (created and set up on first use) */
export function getDb(): Promise<Client> {
  g.__stackfallDb ??= init(makeClient());
  return g.__stackfallDb;
}

/* ---------- small helpers ---------- */

export async function run(sql: string, args: InArgs = []) {
  return (await getDb()).execute({ sql, args });
}

export async function one<T>(sql: string, args: InArgs = []): Promise<T | undefined> {
  const r = await run(sql, args);
  return r.rows[0] as unknown as T | undefined;
}

export async function all<T>(sql: string, args: InArgs = []): Promise<T[]> {
  const r = await run(sql, args);
  return r.rows as unknown as T[];
}

export type { Row };
