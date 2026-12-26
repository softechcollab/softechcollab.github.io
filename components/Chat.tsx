"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  CHAT_MAX, type ChatClientMsg, type ChatMessage, type ChatServerMsg, type DmMessage, type DmThread,
} from "@/lib/chat/protocol";
import Avatar from "./Avatar";

type Status = "connecting" | "open" | "closed" | "disabled";
type Me = { username: string; isAdmin: boolean } | null;
type Line = { id: number; username: string; text: string; at: number };

/** other components open a DM with: window.dispatchEvent(new CustomEvent(DM_EVENT, { detail: "name" })) */
export const DM_EVENT = "stackfall:dm";

const time = (at: number) => new Date(at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
const day = (at: number) => new Date(at).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });
const same = (a: string | null | undefined, b: string | null | undefined) => !!a && !!b && a.toLowerCase() === b.toLowerCase();
const profileUrl = (name: string) => `/u/${encodeURIComponent(name)}`;

// a stable colour per name, so people are easy to tell apart
const NAME_COLORS = ["#ffcf5c", "#4dd0e1", "#b388ff", "#69f0ae", "#ff8a9a", "#ffab40", "#82b1ff"];
const nameColor = (name: string) => NAME_COLORS[[...name.toLowerCase()].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7) % NAME_COLORS.length];

export default function Chat({ compact = false }: { compact?: boolean }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [me, setMe] = useState<Me>(null);
  const [online, setOnline] = useState(0);
  const [status, setStatus] = useState<Status>("connecting");
  const [error, setError] = useState("");
  const [text, setText] = useState("");
  const [news, setNews] = useState<{ id: number; title: string } | null>(null);
  const [tab, setTabState] = useState<string | null>(null); // null = General, otherwise the DM partner
  const [threads, setThreads] = useState<DmThread[]>([]);
  const [dms, setDms] = useState<Record<string, DmMessage[]>>({}); // key: partner name, lower case
  const ws = useRef<WebSocket | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const stick = useRef(true); // keep scrolled to the newest message unless the user scrolled up
  const tabRef = useRef<string | null>(null);
  const meRef = useRef<Me>(null);
  const pendingDm = useRef<string | null>(null); // DM to open once connected

  function setTab(t: string | null) {
    tabRef.current = t;
    setTabState(t);
    stick.current = true;
  }

  function sendMsg(msg: ChatClientMsg) {
    if (ws.current?.readyState === WebSocket.OPEN) ws.current.send(JSON.stringify(msg));
  }

  function openDm(name: string) {
    const n = name.trim();
    if (!n) return;
    if (!meRef.current || ws.current?.readyState !== WebSocket.OPEN) {
      pendingDm.current = n;
      return;
    }
    if (same(n, meRef.current.username)) return;
    setTab(n);
    setThreads(ts => (ts.some(t => same(t.with, n)) ? ts.map(t => (same(t.with, n) ? { ...t, unread: 0 } : t)) : [{ with: n, unread: 0, lastAt: Date.now() }, ...ts]));
    sendMsg({ t: "dm-open", with: n });
  }
  const openDmRef = useRef(openDm);
  openDmRef.current = openDm;

  useEffect(() => {
    let stopped = false;
    let retry = 1000;
    let timer: ReturnType<typeof setTimeout> | undefined;

    function connect() {
      setStatus("connecting");
      const proto = window.location.protocol === "https:" ? "wss" : "ws";
      const sock = new WebSocket(`${proto}://${window.location.host}/chat-ws`);
      ws.current = sock;
      sock.onopen = () => { retry = 1000; };
      sock.onmessage = e => {
        let msg: ChatServerMsg;
        try { msg = JSON.parse(String(e.data)); } catch { return; }
        switch (msg.t) {
          case "hello": {
            meRef.current = msg.me;
            setMe(msg.me);
            setMessages(msg.history);
            setOnline(msg.online);
            setThreads(msg.threads ?? []);
            setStatus("open");
            stick.current = true;
            const reopen = pendingDm.current ?? tabRef.current;
            pendingDm.current = null;
            if (reopen && msg.me) openDmRef.current(reopen);
            break;
          }
          case "msg":
            setMessages(ms => [...ms.slice(-199), msg.m]);
            break;
          case "deleted":
            setMessages(ms => ms.filter(m => m.id !== msg.id));
            break;
          case "online":
            setOnline(msg.n);
            break;
          case "error":
            setError(msg.message);
            break;
          case "news":
            setNews({ id: msg.id, title: msg.title });
            break;
          case "dm-history":
            setDms(d => ({ ...d, [msg.with.toLowerCase()]: msg.messages }));
            if (same(tabRef.current, msg.with)) setTab(msg.with); // use the exact spelling
            setThreads(ts => ts.map(t => (same(t.with, msg.with) ? { ...t, with: msg.with } : t)));
            break;
          case "dm": {
            const m = msg.m;
            const mine = same(m.from, meRef.current?.username);
            const other = mine ? m.to : m.from;
            const key = other.toLowerCase();
            const active = same(tabRef.current, other);
            setDms(d => (d[key] ? { ...d, [key]: [...d[key].slice(-199), m] } : d));
            setThreads(ts => {
              const prev = ts.find(t => same(t.with, other));
              const unread = !mine && !active ? (prev?.unread ?? 0) + 1 : 0;
              return [{ with: other, unread, lastAt: m.at }, ...ts.filter(t => !same(t.with, other))];
            });
            if (!mine && active) sendMsg({ t: "dm-read", with: other });
            break;
          }
        }
      };
      sock.onclose = e => {
        if (stopped) return;
        if (e.code === 4001) { setStatus("disabled"); return; }
        setStatus("closed");
        timer = setTimeout(connect, retry);
        retry = Math.min(retry * 2, 15000);
      };
    }

    // a link like /play?dm=name opens that conversation
    const q = new URLSearchParams(window.location.search).get("dm");
    if (q) {
      pendingDm.current = q;
      const url = new URL(window.location.href);
      url.searchParams.delete("dm");
      window.history.replaceState(null, "", url.pathname + url.search);
    }
    const onDm = (e: Event) => openDmRef.current(String((e as CustomEvent<string>).detail || ""));
    window.addEventListener(DM_EVENT, onDm);

    connect();
    return () => {
      stopped = true;
      clearTimeout(timer);
      window.removeEventListener(DM_EVENT, onDm);
      ws.current?.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- connect once
  }, []);

  const lines: Line[] | undefined = tab
    ? dms[tab.toLowerCase()]?.map(m => ({ id: m.id, username: m.from, text: m.text, at: m.at }))
    : messages;

  // scroll to the newest message
  useEffect(() => {
    const el = list.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [lines]);

  // errors fade after a few seconds
  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => setError(""), 4000);
    return () => clearTimeout(t);
  }, [error]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    sendMsg(tab ? { t: "dm", to: tab, text: t } : { t: "say", text: t });
    setText("");
    stick.current = true;
  }

  function remove(m: Line) {
    if (confirm(`Delete this message from ${m.username}?`)) sendMsg({ t: "delete", id: m.id });
  }

  const unreadTotal = threads.reduce((n, t) => n + t.unread, 0);

  return (
    <div className={`chat${compact ? " compact" : ""}`}>
      <div className="chat-head">
        <div>
          {compact ? <h2>Chat</h2> : <h1>Chat</h1>}
          {!compact && <p className="muted small">Say hi, find a rival, share tips. Be kind.</p>}
        </div>
        <span className={`chat-status ${status}`}>
          <i aria-hidden="true" />
          {status === "open" ? `${online} here now` : status === "connecting" ? "Connecting…" : status === "disabled" ? "Account disabled" : "Reconnecting…"}
        </span>
      </div>

      {me && (
        <div className="chat-tabs" role="tablist" aria-label="Conversations">
          <button type="button" role="tab" aria-selected={!tab} className={!tab ? "on" : ""} onClick={() => setTab(null)}>
            # General
          </button>
          {threads.map(t => (
            <button
              type="button"
              role="tab"
              key={t.with.toLowerCase()}
              aria-selected={same(tab, t.with)}
              className={same(tab, t.with) ? "on" : ""}
              onClick={() => openDm(t.with)}
              title={`Private chat with ${t.with}`}
            >
              <Avatar name={t.with} size={18} />
              <span className="tab-name">{t.with}</span>
              {t.unread > 0 && <span className="badge">{t.unread}</span>}
            </button>
          ))}
          {threads.length === 0 && <span className="tabs-hint">DMs: click 💬 next to a player</span>}
        </div>
      )}

      {news && (
        <div className="chat-news" role="status">
          <span aria-hidden="true">📰</span>
          <Link href={`/news/${news.id}`}><b>News:</b> {news.title}</Link>
          <button type="button" onClick={() => setNews(null)} aria-label="Dismiss">×</button>
        </div>
      )}

      {tab && (
        <div className="dm-head">
          <Avatar name={tab} size={26} />
          <span>Private chat with <Link href={profileUrl(tab)}><b>{tab}</b></Link></span>
          {unreadTotal > 0 && <span className="muted small">{unreadTotal} unread elsewhere</span>}
        </div>
      )}

      <div
        className="chat-list"
        ref={list}
        role="log"
        aria-live="polite"
        onScroll={e => {
          const el = e.currentTarget;
          stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
        }}
      >
        {tab && !lines && <p className="chat-empty">Loading…</p>}
        {status === "open" && lines && lines.length === 0 && (
          <p className="chat-empty">{tab ? `No messages with ${tab} yet. Say hi!` : "No messages yet. Start the conversation!"}</p>
        )}
        {lines?.map((m, i) => {
          const prev = lines[i - 1];
          const newDay = !prev || day(prev.at) !== day(m.at);
          const grouped = !newDay && prev && prev.username === m.username && m.at - prev.at < 3 * 60_000;
          const mine = same(me?.username, m.username);
          return (
            <div key={m.id}>
              {newDay && <div className="chat-day"><span>{day(m.at)}</span></div>}
              <div className={`chat-msg${mine ? " mine" : ""}${grouped ? " grouped" : ""}`}>
                {!grouped && (
                  <Link href={profileUrl(m.username)} className="chat-av" title={`${m.username}'s profile`}>
                    <Avatar name={m.username} size={compact ? 30 : 34} />
                  </Link>
                )}
                {!grouped && (
                  <div className="chat-meta">
                    <Link href={profileUrl(m.username)} className="chat-name" style={{ color: nameColor(m.username) }}>{m.username}</Link>
                    <time dateTime={new Date(m.at).toISOString()}>{time(m.at)}</time>
                    {!tab && me && !mine && (
                      <button type="button" className="chat-dm" onClick={() => openDm(m.username)} title={`Message ${m.username} privately`}>💬</button>
                    )}
                  </div>
                )}
                <p>{m.text}</p>
                {!tab && me?.isAdmin && (
                  <button type="button" className="chat-del" onClick={() => remove(m)} aria-label={`Delete message from ${m.username}`}>×</button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {error && <p className="chat-error" role="alert">{error}</p>}

      {me ? (
        <form className="chat-form" onSubmit={submit}>
          <input
            value={text}
            onChange={e => setText(e.target.value)}
            maxLength={CHAT_MAX}
            placeholder={tab ? `Message ${tab} privately…` : `Message everyone as ${me.username}…`}
            aria-label={tab ? `Message to ${tab}` : "Message to everyone"}
            disabled={status !== "open"}
            autoComplete="off"
          />
          {text.length > CHAT_MAX - 50 && <span className="chat-count">{CHAT_MAX - text.length}</span>}
          <button className="btn btn-primary" disabled={status !== "open" || !text.trim()}>Send</button>
        </form>
      ) : (
        <div className="chat-guest">
          <span>Reading as a guest.</span>
          <Link href="/signin" className="btn btn-primary">Sign in to chat</Link>
          <Link href="/signup" className="btn btn-ghost">Sign up</Link>
        </div>
      )}
    </div>
  );
}
