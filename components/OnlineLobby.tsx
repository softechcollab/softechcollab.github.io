"use client";

import { useState } from "react";
import Link from "next/link";
import type { LobbyUser, PublicUser } from "@/lib/online/protocol";
import { countryName } from "@/lib/countries";
import Avatar from "./Avatar";
import Chat, { DM_EVENT } from "./Chat";

const pts = (u: { wins: number; losses: number }) => {
  const p = u.wins - u.losses;
  return `${p > 0 ? "+" : ""}${p} pts`;
};
const profileUrl = (name: string) => `/u/${encodeURIComponent(name)}`;

type Status = "connecting" | "idle" | "queue" | "room" | "countdown" | "playing" | "over" | "closed";

export default function OnlineLobby(props: {
  me: PublicUser | null;
  isAdmin: boolean;
  status: Status;
  code: string | null;
  error: string;
  notice: string;
  lobby: LobbyUser[];
  incoming: PublicUser[];
  outgoing: PublicUser | null;
  onQuick: () => void;
  onCreate: () => void;
  onJoin: (code: string) => void;
  onCancel: () => void;
  onInvite: (name: string) => void;
  onUninvite: () => void;
  onAccept: (name: string) => void;
  onDecline: (name: string) => void;
  onReconnect: () => void;
  onSignOut: () => void;
}) {
  const { me, status, lobby, incoming, outgoing } = props;
  const [joinCode, setJoinCode] = useState("");
  const others = lobby.filter(u => u.username.toLowerCase() !== me?.username.toLowerCase());
  const idle = status === "idle";
  const waiting = status === "queue" || status === "room";

  return (
    <div className="lobby">
      <header className="lobby-top">
        <Link href="/" className="brand" aria-label="Stackfall home">
          <span className="brand-mark" aria-hidden="true"><i /><i /><i /><i /></span>
          STACKFALL
        </Link>
        <nav className="lobby-nav">
          <Link href="/">Home</Link>
          <Link href="/me">My page</Link>
          <Link href="/ranking">Ranking</Link>
          <Link href="/news">News</Link>
          {props.isAdmin && <Link href="/admin">Admin</Link>}
          <button type="button" className="link" onClick={props.onSignOut}>Sign out</button>
        </nav>
        {me && (
          <Link href="/me" className="lobby-me" title="My page">
            <Avatar name={me.username} size={36} />
            <div>
              <b>{me.username}</b>
              <small>{pts(me)} · {me.wins} W {me.losses} L</small>
            </div>
          </Link>
        )}
      </header>

      <div className="lobby-grid">
        {/* ---------- players ---------- */}
        <section className="lobby-card players">
          <div className="lobby-card-head">
            <h2>Players online</h2>
            <span className="count">{others.length}</span>
          </div>

          {incoming.length > 0 && (
            <div className="invites">
              {incoming.map(u => (
                <div className="invite" key={u.username} role="alert">
                  <Avatar name={u.username} size={40} />
                  <div className="invite-text">
                    <b>{u.username}</b> challenged you!
                    <small>{pts(u)} · {u.wins} W {u.losses} L</small>
                  </div>
                  <div className="invite-actions">
                    <button className="btn btn-primary" onClick={() => props.onAccept(u.username)} disabled={!idle}>Play</button>
                    <button className="btn btn-ghost" onClick={() => props.onDecline(u.username)}>No</button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {outgoing && (
            <div className="invite sent">
              <Avatar name={outgoing.username} size={40} />
              <div className="invite-text">
                Waiting for <b>{outgoing.username}</b> to answer…
              </div>
              <button className="btn btn-ghost" onClick={props.onUninvite}>Cancel</button>
            </div>
          )}
          {props.notice && <p className="lobby-notice">{props.notice}</p>}

          <ul className="player-list">
            {others.map(u => (
              <li key={u.username} className={u.status}>
                <Link href={profileUrl(u.username)} className="pl-avatar" title={`${u.username}'s profile`}>
                  <Avatar name={u.username} size={42} />
                  <i className="presence" aria-hidden="true" />
                </Link>
                <div className="pl-info">
                  <Link href={profileUrl(u.username)} className="pl-name">{u.username}</Link>
                  <small>
                    {u.country ? countryName(u.country) : "—"} · {pts(u)}
                  </small>
                </div>
                <button
                  type="button"
                  className="pl-dm"
                  title={`Message ${u.username} privately`}
                  aria-label={`Message ${u.username} privately`}
                  onClick={() => window.dispatchEvent(new CustomEvent(DM_EVENT, { detail: u.username }))}
                >
                  💬
                </button>
                {u.status === "busy" ? (
                  <span className="pl-busy">In a game</span>
                ) : outgoing?.username === u.username ? (
                  <span className="pl-busy">Asked…</span>
                ) : (
                  <button className="btn btn-primary pl-go" disabled={!idle || !!outgoing} onClick={() => props.onInvite(u.username)}>
                    Challenge
                  </button>
                )}
              </li>
            ))}
            {status !== "connecting" && others.length === 0 && (
              <li className="empty-players">
                Nobody else is online right now. Try <b>Quick match</b> and wait a moment, or share a room code with a friend.
              </li>
            )}
          </ul>
        </section>

        {/* ---------- play ---------- */}
        <section className="lobby-card play">
          <div className="lobby-card-head"><h2>Play</h2></div>
          {props.error && <p className="error" role="alert">{props.error}</p>}

          {status === "connecting" && <p className="muted pulse">Connecting…</p>}

          {status === "closed" && (
            <>
              <p className="muted">You&apos;re offline.</p>
              <button className="btn btn-primary btn-block" onClick={props.onReconnect}>Reconnect</button>
            </>
          )}

          {(idle || waiting) && (
            <>
              {status === "queue" ? (
                <div className="waiting">
                  <p className="pulse">Looking for an opponent…</p>
                  <button className="btn btn-ghost btn-block" onClick={props.onCancel}>Cancel</button>
                </div>
              ) : (
                <button className="btn btn-primary btn-block btn-lg" onClick={props.onQuick} disabled={!idle}>⚡ Quick match</button>
              )}
              <p className="small muted">Plays the next person who&apos;s also looking.</p>

              <div className="divider"><span>or with a friend</span></div>

              {status === "room" ? (
                <div className="waiting">
                  <p>Your room code</p>
                  <div className="room-code">{props.code}</div>
                  <p className="small muted pulse">Send this code to a friend. Waiting for them to join…</p>
                  <button className="btn btn-ghost btn-block" onClick={props.onCancel}>Cancel</button>
                </div>
              ) : (
                <>
                  <button className="btn btn-ghost btn-block" onClick={props.onCreate} disabled={!idle}>Create a room</button>
                  <form
                    className="join-row"
                    onSubmit={e => {
                      e.preventDefault();
                      if (joinCode.trim()) props.onJoin(joinCode.trim());
                    }}
                  >
                    <input value={joinCode} maxLength={5} placeholder="Room code" aria-label="Room code" autoComplete="off"
                      onChange={e => setJoinCode(e.target.value.toUpperCase())} disabled={!idle} />
                    <button className="btn btn-ghost" disabled={!idle || !joinCode.trim()}>Join</button>
                  </form>
                </>
              )}
            </>
          )}

          <div className="lobby-help small muted">
            <b>Controls:</b> ← → move · ↑ rotate · ↓ soft drop · Space drop · C hold
          </div>
        </section>

        {/* ---------- chat ---------- */}
        <section className="lobby-card chat-card">
          <Chat compact />
        </section>
      </div>
    </div>
  );
}
