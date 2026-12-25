// Site-wide chat room over a WebSocket at /chat-ws. Anyone can read; signed-in users can write.
// Runs inside the Node server (server.ts). Plain Node TypeScript: `import type` for types, no enums.
import type { IncomingMessage, Server } from "node:http";
import type { Duplex } from "node:stream";
import { WebSocketServer, WebSocket } from "ws";
import { SESSION_COOKIE, getUserBySession, readCookie } from "../lib/server/auth.ts";
import type { User } from "../lib/server/auth.ts";
import { all, run } from "../lib/server/db.ts";
import { CHAT_HISTORY, CHAT_MAX } from "../lib/chat/protocol.ts";
import type { ChatClientMsg, ChatMessage, ChatServerMsg } from "../lib/chat/protocol.ts";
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
    try {
      user = await getUserBySession(readCookie(req.headers.cookie, SESSION_COOKIE));
      past = await history();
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
