"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CHAT_MAX, type ChatClientMsg, type ChatMessage, type ChatServerMsg } from "@/lib/chat/protocol";
import Avatar from "./Avatar";

type Status = "connecting" | "open" | "closed" | "disabled";
type Me = { username: string; isAdmin: boolean } | null;

const time = (at: number) => new Date(at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
const day = (at: number) => new Date(at).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });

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
  const ws = useRef<WebSocket | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const stick = useRef(true); // keep scrolled to the newest message unless the user scrolled up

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
          case "hello":
            setMe(msg.me);
            setMessages(msg.history);
            setOnline(msg.online);
            setStatus("open");
            stick.current = true;
            break;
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

    connect();
    return () => {
      stopped = true;
      clearTimeout(timer);
      ws.current?.close();
    };
  }, []);

  // scroll to the newest message
  useEffect(() => {
    const el = list.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  // errors fade after a few seconds
  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => setError(""), 4000);
    return () => clearTimeout(t);
  }, [error]);

  function sendMsg(msg: ChatClientMsg) {
    if (ws.current?.readyState === WebSocket.OPEN) ws.current.send(JSON.stringify(msg));
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    sendMsg({ t: "say", text: t });
    setText("");
    stick.current = true;
  }

  function remove(m: ChatMessage) {
    if (confirm(`Delete this message from ${m.username}?`)) sendMsg({ t: "delete", id: m.id });
  }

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

      {news && (
        <div className="chat-news" role="status">
          <span aria-hidden="true">📰</span>
          <Link href={`/news/${news.id}`}><b>News:</b> {news.title}</Link>
          <button type="button" onClick={() => setNews(null)} aria-label="Dismiss">×</button>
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
        {status === "open" && messages.length === 0 && (
          <p className="chat-empty">No messages yet. Start the conversation!</p>
        )}
        {messages.map((m, i) => {
          const prev = messages[i - 1];
          const newDay = !prev || day(prev.at) !== day(m.at);
          const grouped = !newDay && prev && prev.username === m.username && m.at - prev.at < 3 * 60_000;
          const mine = me?.username.toLowerCase() === m.username.toLowerCase();
          return (
            <div key={m.id}>
              {newDay && <div className="chat-day"><span>{day(m.at)}</span></div>}
              <div className={`chat-msg${mine ? " mine" : ""}${grouped ? " grouped" : ""}`}>
                {!grouped && <span className="chat-av"><Avatar name={m.username} size={compact ? 30 : 34} /></span>}
                {!grouped && (
                  <div className="chat-meta">
                    <b style={{ color: nameColor(m.username) }}>{m.username}</b>
                    <time dateTime={new Date(m.at).toISOString()}>{time(m.at)}</time>
                  </div>
                )}
                <p>{m.text}</p>
                {me?.isAdmin && (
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
            placeholder={`Message as ${me.username}…`}
            aria-label="Message"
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
