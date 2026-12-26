// Chat over a WebSocket at /chat-ws: the General room (anyone can read; signed-in users can write)
// and DMs, private messages between two signed-in players.
// Runs inside the Node server (server.ts). Plain Node TypeScript: `import type` for types, no enums.
import type { IncomingMessage, Server } from "node:http";
import type { Duplex } from "node:stream";
import { WebSocketServer, WebSocket } from "ws";
import { SESSION_COOKIE, getUserBySession, readCookie } from "../lib/server/auth.ts";
import type { User } from "../lib/server/auth.ts";
import { all, one, run } from "../lib/server/db.ts";
import { CHAT_HISTORY, CHAT_MAX, DM_HISTORY } from "../lib/chat/protocol.ts";
import type { ChatClientMsg, ChatMessage, ChatServerMsg, DmMessage, DmThread } from "../lib/chat/protocol.ts";
import { reject, sameOrigin } from "./realtime.ts";

const KEEP = 1000; // messages kept in the database
const BURST = 5; // at most this many messages...
const WINDOW = 10_000; // ...per 10 seconds per user

interface ChatClient {
  ws: WebSocket;
  user: User | null;
  alive: boolean;
}

const live = globalThis as unknown as {
  __stackfallKick?: (userId: number) => void;
  __stackfallNews?: (n: { id: number; title: string }) => void;
};

/** remove control characters and squeeze whitespace; returns "" for nothing left */
function clean(text: unknown): string {
  if (typeof text !== "string") return "";
  return text
    .replace(/[\u0000-\u0008\u000B-\u001F\u007F​-‏‪-‮⁦-⁩]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

async function history(): Promise<ChatMessage[]> {
  const rows = await all<{ id: number; username: string; country: string | null; body: string; created_at: number }>(
    "SELECT id, username, country, body, created_at FROM chat_messages ORDER BY id DESC LIMIT ?",
    [CHAT_HISTORY],
  );
  return rows.reverse().map(r => ({ id: r.id, username: r.username, country: r.country, text: r.body, at: r.created_at }));
}

/** the DM conversations of a signed-in player, newest first */
async function threads(userId: number): Promise<DmThread[]> {
  const rows = await all<{ username: string; last_at: number; unread: number }>(
    `SELECT u.username, MAX(d.created_at) AS last_at,
            SUM(CASE WHEN d.to_id = ? AND d.read_at IS NULL THEN 1 ELSE 0 END) AS unread
     FROM (SELECT CASE WHEN from_id = ? THEN to_id ELSE from_id END AS other_id, to_id, read_at, created_at
           FROM dm_messages WHERE from_id = ? OR to_id = ?) d
     JOIN users u ON u.id = d.other_id
     GROUP BY d.other_id ORDER BY last_at DESC LIMIT 50`,
    [userId, userId, userId, userId],
  );
  return rows.map(r => ({ with: r.username, lastAt: Number(r.last_at), unread: Number(r.unread) }));
}

async function findUser(name: unknown): Promise<{ id: number; username: string } | null> {
  if (typeof name !== "string" || !name || name.length > 40) return null;
  const row = await one<{ id: number; username: string }>(
    "SELECT id, username FROM users WHERE username = ? COLLATE NOCASE AND banned = 0", [name]);
  return row ? { id: Number(row.id), username: row.username } : null;
}

async function dmHistory(me: User, other: { id: number; username: string }): Promise<DmMessage[]> {
  const rows = await all<{ id: number; from_id: number; body: string; created_at: number }>(
    `SELECT id, from_id, body, created_at FROM dm_messages
     WHERE (from_id = ? AND to_id = ?) OR (from_id = ? AND to_id = ?)
     ORDER BY id DESC LIMIT ?`,
    [me.id, other.id, other.id, me.id, DM_HISTORY],
  );
  return rows.reverse().map(r => {
    const mine = Number(r.from_id) === me.id;
    return { id: Number(r.id), from: mine ? me.username : other.username, to: mine ? other.username : me.username, text: r.body, at: Number(r.created_at) };
  });
}

export function attachChat(server: Server): void {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 4 * 1024 });
  const clients = new Set<ChatClient>();
  const recent = new Map<number, number[]>(); // user id -> send times
  let inserts = 0;

  const send = (c: ChatClient, msg: ChatServerMsg) => {
    if (c.ws.readyState === WebSocket.OPEN) c.ws.send(JSON.stringify(msg));
  };
  const broadcast = (msg: ChatServerMsg) => {
    const data = JSON.stringify(msg);
    for (const c of clients) if (c.ws.readyState === WebSocket.OPEN) c.ws.send(data);
  };
  const online = () => clients.size;

  // banned or deleted users are dropped from chat too
  const kickGame = live.__stackfallKick;
  live.__stackfallKick = (userId: number) => {
    kickGame?.(userId);
    for (const c of clients) if (c.user?.id === userId) c.ws.close(4001, "Account disabled");
  };

  // an admin published news (lib/server/news.ts): tell everyone in the lobby
  live.__stackfallNews = n => broadcast({ t: "news", id: n.id, title: n.title });

  function tooFast(userId: number): boolean {
    const now = Date.now();
    const times = (recent.get(userId) ?? []).filter(t => now - t < WINDOW);
    if (times.length >= BURST) {
      recent.set(userId, times);
      return true;
    }
    times.push(now);
    recent.set(userId, times);
    return false;
  }

  async function handle(c: ChatClient, msg: ChatClientMsg): Promise<void> {
    if (msg.t === "say") {
      if (!c.user) return send(c, { t: "error", message: "Sign in to chat." });
      const text = clean(msg.text);
      if (!text) return;
      if (text.length > CHAT_MAX) return send(c, { t: "error", message: `Messages can be up to ${CHAT_MAX} characters.` });
      if (tooFast(c.user.id)) return send(c, { t: "error", message: "Slow down a little." });

      const at = Date.now();
      const res = await run(
        "INSERT INTO chat_messages (user_id, username, country, body, created_at) VALUES (?, ?, ?, ?, ?)",
        [c.user.id, c.user.username, c.user.country, text, at],
      );
      const id = Number(res.lastInsertRowid);
      broadcast({ t: "msg", m: { id, username: c.user.username, country: c.user.country, text, at } });
      if (++inserts % 50 === 0) await run("DELETE FROM chat_messages WHERE id <= ?", [id - KEEP]);
    } else if (msg.t === "dm") {
      if (!c.user) return send(c, { t: "error", message: "Sign in to send messages." });
      const text = clean(msg.text);
      if (!text) return;
      if (text.length > CHAT_MAX) return send(c, { t: "error", message: `Messages can be up to ${CHAT_MAX} characters.` });
      const other = await findUser(msg.to);
      if (!other) return send(c, { t: "error", message: "That player doesn\u2019t exist." });
      if (other.id === c.user.id) return send(c, { t: "error", message: "You can\u2019t message yourself." });
      if (tooFast(c.user.id)) return send(c, { t: "error", message: "Slow down a little." });
      const at = Date.now();
      const res = await run("INSERT INTO dm_messages (from_id, to_id, body, created_at) VALUES (?, ?, ?, ?)", [c.user.id, other.id, text, at]);
      const m: DmMessage = { id: Number(res.lastInsertRowid), from: c.user.username, to: other.username, text, at };
      const me = c.user.id;
      for (const x of clients) if (x.user && (x.user.id === me || x.user.id === other.id)) send(x, { t: "dm", m });
    } else if (msg.t === "dm-open" || msg.t === "dm-read") {
      if (!c.user) return;
      const other = await findUser(msg.with);
      if (!other) return send(c, { t: "error", message: "That player doesn\u2019t exist." });
      await run("UPDATE dm_messages SET read_at = ? WHERE from_id = ? AND to_id = ? AND read_at IS NULL", [Date.now(), other.id, c.user.id]);
      if (msg.t === "dm-open") send(c, { t: "dm-history", with: other.username, messages: await dmHistory(c.user, other) });
    } else if (msg.t === "delete") {
      if (!c.user?.isAdmin) return;
      const id = Number(msg.id);
      if (!Number.isInteger(id)) return;
      await run("DELETE FROM chat_messages WHERE id = ?", [id]);
      broadcast({ t: "deleted", id });
    }
  }

  server.on("upgrade", async (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    const path = (req.url || "").split("?")[0];
    if (path !== "/chat-ws") return;
    if (!sameOrigin(req)) return reject(socket, "403 Forbidden");

    let user: User | null = null;
    let past: ChatMessage[] = [];
    let myThreads: DmThread[] = [];
    try {
      user = await getUserBySession(readCookie(req.headers.cookie, SESSION_COOKIE));
      past = await history();
      if (user) myThreads = await threads(user.id);
    } catch (err) {
      console.error("Chat setup failed", err);
    }

    wss.handleUpgrade(req, socket, head, ws => {
      const client: ChatClient = { ws, user, alive: true };
      ws.on("pong", () => { client.alive = true; });
      ws.on("message", data => {
        let msg: ChatClientMsg;
        try {
          msg = JSON.parse(String(data)) as ChatClientMsg;
        } catch {
          return;
        }
        if (msg && typeof msg === "object" && typeof msg.t === "string") {
          handle(client, msg).catch(err => {
            console.error("Chat message failed", err);
            send(client, { t: "error", message: "Couldn't send that. Try again." });
          });
        }
      });
      ws.on("close", () => {
        clients.delete(client);
        broadcast({ t: "online", n: online() });
      });
      ws.on("error", () => ws.terminate());
      clients.add(client);
      send(client, {
        t: "hello",
        me: user ? { username: user.username, isAdmin: user.isAdmin } : null,
        history: past,
        online: online(),
        threads: myThreads,
      });
      broadcast({ t: "online", n: online() });
    });
  });

  const heartbeat = setInterval(() => {
    for (const c of clients) {
      if (!c.alive) {
        c.ws.terminate();
        continue;
      }
      c.alive = false;
      c.ws.ping();
    }
  }, 30_000);
  server.on("close", () => clearInterval(heartbeat));
}
