// SQLite database (built into Node 24, no extra install).
// Used by both the Next.js route handlers and the WebSocket server, so this file
// must stay plain TypeScript that Node can run directly (no enums, `import type` for types).
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import path from "node:path";

const DATA_DIR = process.env.DATA_DIR || path.join(process.cwd(), "data");

const globalForDb = globalThis as unknown as { __stackfallDb?: DatabaseSync };

export function getDb(): DatabaseSync {
  if (globalForDb.__stackfallDb) return globalForDb.__stackfallDb;

  mkdirSync(DATA_DIR, { recursive: true });
  const db = new DatabaseSync(path.join(DATA_DIR, "stackfall.db"));
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;

    CREATE TABLE IF NOT EXISTS users (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      username      TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      wins          INTEGER NOT NULL DEFAULT 0,
      losses        INTEGER NOT NULL DEFAULT 0,
      created_at    INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);
  `);

  // columns added after the first version: add them to older databases
  const cols = new Set((db.prepare("PRAGMA table_info(users)").all() as { name: string }[]).map(c => c.name));
  if (!cols.has("email")) db.exec("ALTER TABLE users ADD COLUMN email TEXT");
  if (!cols.has("country")) db.exec("ALTER TABLE users ADD COLUMN country TEXT");
  if (!cols.has("birth_date")) db.exec("ALTER TABLE users ADD COLUMN birth_date TEXT");
  if (!cols.has("is_admin")) db.exec("ALTER TABLE users ADD COLUMN is_admin INTEGER NOT NULL DEFAULT 0");
  if (!cols.has("banned")) db.exec("ALTER TABLE users ADD COLUMN banned INTEGER NOT NULL DEFAULT 0");
  db.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS users_email ON users(email COLLATE NOCASE) WHERE email IS NOT NULL;

    CREATE TABLE IF NOT EXISTS matches (
      id        INTEGER PRIMARY KEY AUTOINCREMENT,
      winner_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      loser_id  INTEGER REFERENCES users(id) ON DELETE SET NULL,
      reason    TEXT NOT NULL,
      ended_at  INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS matches_ended ON matches(ended_at);
  `);

  globalForDb.__stackfallDb = db;
  return db;
}
