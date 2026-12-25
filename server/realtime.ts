// Online play: lobby of players, challenges, quick match, private rooms and relaying board state between two players.
// Runs inside the Node server (server.ts). Plain Node TypeScript: `import type` for types, no enums.
import type { IncomingMessage, Server } from "node:http";
import type { Duplex } from "node:stream";
import { WebSocketServer, WebSocket } from "ws";
import { SESSION_COOKIE, getUserBySession, readCookie, recordResult } from "../lib/server/auth.ts";
import type { User } from "../lib/server/auth.ts";
import type { ClientMsg, LobbyUser, PublicUser, ServerMsg } from "../lib/online/protocol.ts";

const COLS = 10;
const ROWS = 20;
const COUNTDOWN = 3;
const START_ROWS = 2;
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O or 1/I

interface Client {
  ws: WebSocket;
  user: User;
  room: Room | null;
  alive: boolean;
  /** the player this client has challenged, waiting for an answer */
  invite: Client | null;
}

interface Room {
  code: string | null;
  players: Client[];
  state: "waiting" | "countdown" | "playing" | "over";
  rematch: Set<Client>;
  timer: ReturnType<typeof setTimeout> | null;
}

const queue: Client[] = [];
const rooms = new Map<string, Room>();
const clients = new Set<Client>();

const pub = (u: User): PublicUser => ({ username: u.username, country: u.country, wins: u.wins, losses: u.losses });

/** live numbers for the admin page (same process, read through globalThis) */
export interface LiveStats { connected: number; playing: number; waiting: number; queue: number }
const live = globalThis as unknown as {
  __stackfallLive?: () => LiveStats;
  __stackfallKick?: (userId: number) => void;
};

function send(c: Client, msg: ServerMsg): void {
  if (c.ws.readyState === WebSocket.OPEN) c.ws.send(JSON.stringify(msg));
}

const other = (room: Room, c: Client): Client | undefined => room.players.find(p => p !== c);

function makeCode(): string {
  let code = "";
  do {
    code = Array.from({ length: 5 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join("");
  } while (rooms.has(code));
  return code;
}

function makeStartRows(n: number): boolean[][] {
  return Array.from({ length: n }, () => {
    const row = Array<boolean>(COLS).fill(true);
    const gaps = 1 + Math.floor(Math.random() * 3);
    let made = 0;
    while (made < gaps) {
      const c = Math.floor(Math.random() * COLS);
      if (row[c]) {
        row[c] = false;
        made++;
      }
    }
    return row;
  });
}

function newRoom(players: Client[], code: string | null): Room {
  const room: Room = { code, players, state: "waiting", rematch: new Set(), timer: null };
  for (const p of players) p.room = room;
  if (code) rooms.set(code, room);
  return room;
}

function closeRoom(room: Room): void {
  if (room.timer) clearTimeout(room.timer);
  room.timer = null;
  if (room.code) rooms.delete(room.code);
  for (const p of room.players) if (p.room === room) p.room = null;
  room.players = [];
}

function startCountdown(room: Room): void {
  const [a, b] = room.players;
  room.state = "countdown";
  room.rematch.clear();
  send(a, { t: "matched", opponent: pub(b.user) });
  send(b, { t: "matched", opponent: pub(a.user) });

  let seconds = COUNTDOWN;
  const tick = () => {
    if (room.state !== "countdown") return;
    if (seconds > 0) {
      for (const p of room.players) send(p, { t: "countdown", seconds });
      seconds--;
      room.timer = setTimeout(tick, 1000);
      return;
    }
    room.timer = null;
    room.state = "playing";
    const startRows = makeStartRows(START_ROWS);
    for (const p of room.players) send(p, { t: "start", startRows });
  };
  tick();
}

function finish(room: Room, loser: Client, reason: "topout" | "left"): void {
  const winner = other(room, loser);
  room.state = "over";
  if (!winner) return;
  winner.user.wins++;
  loser.user.losses++;
  recordResult(winner.user.id, loser.user.id, reason).catch(err => console.error("Could not save match result", err));
  send(winner, { t: "end", result: "win", reason, you: pub(winner.user), opponent: pub(loser.user) });
  if (reason !== "left") {
    send(loser, { t: "end", result: "lose", reason, you: pub(loser.user), opponent: pub(winner.user) });
  }
}

/** player leaves whatever they are in: the queue, a waiting room, a match */
function leave(c: Client): void {
  const qi = queue.indexOf(c);
  if (qi >= 0) queue.splice(qi, 1);

  const room = c.room;
  if (!room) return;
  const opp = other(room, c);
  if (room.state === "playing") finish(room, c, "left");
  else if (opp) send(opp, { t: "opp-left" });
  closeRoom(room);
}

function isBoardSnapshot(s: unknown): boolean {
  if (!s || typeof s !== "object") return false;
  const grid = (s as { grid?: unknown }).grid;
  return Array.isArray(grid) && grid.length === ROWS && grid.every(r => Array.isArray(r) && r.length === COLS);
}

const busy = (c: Client) => !!c.room || queue.includes(c);
const isOpen = (c: Client) => clients.has(c) && c.ws.readyState === WebSocket.OPEN;
const sameName = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** challenges that can no longer happen (someone left or started another game) are called off */
function sweepInvites(): void {
  for (const c of clients) {
    const t = c.invite;
    if (!t) continue;
    if (!isOpen(c) || busy(c)) {
      c.invite = null;
      send(t, { t: "invite-gone", from: c.user.username });
    } else if (!isOpen(t) || busy(t)) {
      c.invite = null;
      send(c, { t: "declined", by: t.user.username, reason: isOpen(t) ? "busy" : "gone" });
      send(t, { t: "invite-gone", from: c.user.username });
    }
  }
}

/** everyone online, one entry per account (idle if any of their tabs is free) */
function lobbyList(): LobbyUser[] {
  const byId = new Map<number, LobbyUser>();
  for (const c of clients) {
    const prev = byId.get(c.user.id);
    const status = busy(c) ? "busy" : "idle";
    if (!prev) byId.set(c.user.id, { ...pub(c.user), status });
    else if (status === "idle") prev.status = "idle";
  }
  return [...byId.values()].sort((a, b) => (a.status === b.status ? a.username.localeCompare(b.username) : a.status === "idle" ? -1 : 1));
}

let lobbyQueued = false;
/** something changed: tidy up challenges and send everyone the new lobby (batched) */
function changed(): void {
  if (lobbyQueued) return;
  lobbyQueued = true;
  setImmediate(() => {
    lobbyQueued = false;
    sweepInvites();
    const data = JSON.stringify({ t: "lobby", users: lobbyList() } satisfies ServerMsg);
    for (const c of clients) if (c.ws.readyState === WebSocket.OPEN) c.ws.send(data);
  });
}

function handle(c: Client, msg: ClientMsg): void {
  const room = c.room;
  switch (msg.t) {
    case "quick": {
      if (room || queue.includes(c)) return;
      const idx = queue.findIndex(q => q.user.id !== c.user.id);
      if (idx >= 0) {
        const [opp] = queue.splice(idx, 1);
        startCountdown(newRoom([opp, c], null));
      } else {
        queue.push(c);
        send(c, { t: "waiting", code: null });
      }
      return;
    }
    case "create": {
      if (room || queue.includes(c)) return;
      const code = makeCode();
      newRoom([c], code);
      send(c, { t: "waiting", code });
      return;
    }
    case "join": {
      if (room || queue.includes(c)) return;
      const code = String(msg.code || "").trim().toUpperCase();
      const target = rooms.get(code);
      if (!target || target.state !== "waiting" || target.players.length !== 1) {
        send(c, { t: "error", message: "Room not found or already full. Check the code and try again." });
        return;
      }
      if (target.players[0].user.id === c.user.id) {
        send(c, { t: "error", message: "You can't join your own room. Share the code with a friend." });
        return;
      }
      target.players.push(c);
      c.room = target;
      if (target.code) rooms.delete(target.code); // room is full, the code is no longer needed
      target.code = null;
      startCountdown(target);
      return;
    }
    case "cancel":
    case "leave":
      leave(c);
      return;
    case "state": {
      if (!room || room.state !== "playing" || !isBoardSnapshot(msg.s)) return;
      const opp = other(room, c);
      if (opp) send(opp, { t: "opp", s: msg.s });
      return;
    }
    case "attack": {
      if (!room || room.state !== "playing") return;
      if (!Array.isArray(msg.rows) || msg.rows.length < 2 || msg.rows.length > 4) return;
      if (!Array.isArray(msg.colors) || msg.colors.length !== msg.rows.length) return;
      const gap = Math.max(0, Math.min(COLS - 1, Math.floor(Number(msg.gap) || 0)));
      const opp = other(room, c);
      if (opp) send(opp, { t: "attack", rows: msg.rows, colors: msg.colors, gap });
      return;
    }
    case "dead":
      if (room && room.state === "playing") finish(room, c, "topout");
      return;
    case "invite": {
      if (busy(c) || typeof msg.to !== "string") return;
      const target = [...clients].find(x => sameName(x.user.username, msg.to) && x.user.id !== c.user.id && isOpen(x) && !busy(x));
      if (!target) {
        send(c, { t: "error", message: `${msg.to.slice(0, 20)} isn’t free to play right now.` });
        return;
      }
      if (c.invite && c.invite !== target) send(c.invite, { t: "invite-gone", from: c.user.username });
      c.invite = target;
      send(target, { t: "invited", from: pub(c.user) });
      send(c, { t: "invite-sent", to: pub(target.user) });
      return;
    }
    case "uninvite":
      if (c.invite) send(c.invite, { t: "invite-gone", from: c.user.username });
      c.invite = null;
      return;
    case "accept":
    case "decline": {
      if (typeof msg.from !== "string") return;
      const inviter = [...clients].find(x => x.invite === c && sameName(x.user.username, msg.from));
      if (!inviter) {
        if (msg.t === "accept") send(c, { t: "error", message: "That challenge isn’t available any more." });
        return;
      }
      inviter.invite = null;
      if (msg.t === "decline") {
        send(inviter, { t: "declined", by: c.user.username, reason: "declined" });
        return;
      }
      if (busy(inviter) || busy(c) || !isOpen(inviter)) {
        send(c, { t: "error", message: "That challenge isn’t available any more." });
        return;
      }
      if (c.invite) { send(c.invite, { t: "invite-gone", from: c.user.username }); c.invite = null; }
      startCountdown(newRoom([inviter, c], null));
      return;
    }
    case "rematch": {
      if (!room || room.state !== "over" || room.players.length !== 2) return;
      room.rematch.add(c);
      const opp = other(room, c);
      if (room.rematch.size === 2) startCountdown(room);
      else if (opp) send(opp, { t: "opp-rematch" });
      return;
    }
  }
}

export function sameOrigin(req: IncomingMessage): boolean {
  const origin = req.headers.origin;
  if (!origin) return true; // non-browser client; still needs a valid session
  try {
    return new URL(origin).host === req.headers.host;
  } catch {
    return false;
  }
}

export function reject(socket: Duplex, status: string): void {
  socket.write(`HTTP/1.1 ${status}\r\nConnection: close\r\n\r\n`);
  socket.destroy();
}

export function attachRealtime(server: Server): void {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });

  live.__stackfallLive = () => {
    let playing = 0, waiting = 0;
    const seen = new Set<Room>();
    for (const c of clients) {
      if (!c.room || seen.has(c.room)) continue;
      seen.add(c.room);
      if (c.room.state === "playing" || c.room.state === "countdown") playing++;
      else if (c.room.state === "waiting") waiting++;
    }
    return { connected: clients.size, playing, waiting, queue: queue.length };
  };
  // admin banned or deleted a user: drop their connections
  live.__stackfallKick = (userId: number) => {
    for (const c of clients) if (c.user.id === userId) c.ws.close(4001, "Account disabled");
  };

  server.on("upgrade", async (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    const path = (req.url || "").split("?")[0];
    if (path !== "/ws") return; // everything else (e.g. Next.js hot reload) is handled by Next

    if (!sameOrigin(req)) return reject(socket, "403 Forbidden");
    let user: User | null = null;
    try {
      user = await getUserBySession(readCookie(req.headers.cookie, SESSION_COOKIE));
    } catch (err) {
      console.error("Session lookup failed", err);
    }
    if (!user) return reject(socket, "401 Unauthorized");

    const signedIn = user;
    wss.handleUpgrade(req, socket, head, ws => {
      const client: Client = { ws, user: signedIn, room: null, alive: true, invite: null };
      ws.on("pong", () => { client.alive = true; });
      ws.on("message", data => {
        let msg: ClientMsg;
        try {
          msg = JSON.parse(String(data)) as ClientMsg;
        } catch {
          return;
        }
        if (msg && typeof msg === "object" && typeof msg.t === "string") {
          handle(client, msg);
          if (msg.t !== "state" && msg.t !== "attack") changed();
        }
      });
      ws.on("close", () => {
        clients.delete(client);
        if (client.invite) send(client.invite, { t: "invite-gone", from: signedIn.username });
        client.invite = null;
        leave(client);
        changed();
      });
      ws.on("error", () => ws.terminate());
      clients.add(client);
      send(client, { t: "hello", user: pub(signedIn) });
      changed();
    });
  });

  // drop connections that stopped answering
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
