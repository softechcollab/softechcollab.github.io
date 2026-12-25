"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { LEVELS, LEVEL_KEYS, type LevelKey } from "@/lib/stackfall/constants";
import type { BoardStats } from "@/lib/stackfall/board";
import { Match, type EndResult, type Mode, type NetLink, type StageInfo } from "@/lib/stackfall/match";
import { OnlineClient } from "@/lib/online/client";
import type { PublicUser, ServerMsg } from "@/lib/online/protocol";
import { countryFlag } from "@/lib/countries";

type Screen = "main" | "online" | "pause" | "end" | null;
type OnlineStatus = "connecting" | "idle" | "queue" | "room" | "countdown" | "playing" | "over" | "closed";

interface OnlineState {
  status: OnlineStatus;
  code: string | null;
  opponent: PublicUser | null;
  seconds: number;
  error: string;
  oppRematch: boolean;
  rematchSent: boolean;
  oppLeft: boolean;
}

const INTRO = "Clear rows to send junk to your opponent. Top out and you lose.";
const ZERO: BoardStats = { score: 0, lines: 0, level: 1 };
const BEST_KEY = "stackfall-best";
const BOT_KEY = "stackfall-bot";
const ONLINE_START: OnlineState = {
  status: "connecting", code: null, opponent: null, seconds: 0, error: "",
  oppRematch: false, rematchSent: false, oppLeft: false,
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function writeStorage(key: string, value: unknown): void {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable */ }
}

const record = (u: PublicUser | null) => (u ? `${u.wins}–${u.losses}` : "–");
const flagged = (u: PublicUser | null) => (u ? `${countryFlag(u.country)} ${u.username}`.trim() : "");

export default function Stackfall({ user, isAdmin = false }: { user: PublicUser | null; isAdmin?: boolean }) {
  const router = useRouter();
  const playerBoard = useRef<HTMLCanvasElement>(null);
  const playerNext = useRef<HTMLCanvasElement>(null);
  const playerHold = useRef<HTMLCanvasElement>(null);
  const botBoard = useRef<HTMLCanvasElement>(null);
  const botNext = useRef<HTMLCanvasElement>(null);
  const botHold = useRef<HTMLCanvasElement>(null);
  const fx = useRef<HTMLCanvasElement>(null);
  const firstButton = useRef<HTMLButtonElement>(null);
  const match = useRef<Match | null>(null);
  const client = useRef<OnlineClient | null>(null);
  const modeRef = useRef<Mode>("bot");

  const [screen, setScreen] = useState<Screen>("main");
  const [message, setMessage] = useState(INTRO);
  const [endResult, setEndResult] = useState<EndResult | null>(null);
  const [mode, setModeState] = useState<Mode>("bot");
  const [stage, setStage] = useState<StageInfo | null>({ stage: 1, speed: 6, accuracy: 90 });
  const [playerStats, setPlayerStats] = useState<BoardStats>(ZERO);
  const [botStats, setBotStats] = useState<BoardStats>(ZERO);
  const [speed, setSpeed] = useState(6);
  const [accuracy, setAccuracy] = useState(90);
  const [best, setBest] = useState(0);
  const [botRecord, setBotRecord] = useState({ wins: 0, losses: 0 });
  const [me, setMe] = useState<PublicUser | null>(user);
  const [online, setOnline] = useState<OnlineState>(ONLINE_START);
  const [joinCode, setJoinCode] = useState("");
  const [loaded, setLoaded] = useState(false);

  function setMode(m: Mode) {
    modeRef.current = m;
    setModeState(m);
  }

  // restore saved best score and bot settings (browser only)
  useEffect(() => {
    setBest(Number(readStorage(BEST_KEY, 0)) || 0);
    const saved = readStorage<{ s?: number | string; a?: number | string } | null>(BOT_KEY, null);
    if (saved && saved.s != null && saved.a != null) {
      setSpeed(Number(saved.s));
      setAccuracy(Number(saved.a));
    }
    setLoaded(true);
  }, []);

  useEffect(() => { if (loaded) writeStorage(BOT_KEY, { s: speed, a: accuracy }); }, [speed, accuracy, loaded]);
  useEffect(() => { if (loaded) writeStorage(BEST_KEY, best); }, [best, loaded]);

  // create the game engine once the canvases exist
  useEffect(() => {
    const m = new Match(
      {
        playerBoard: playerBoard.current!,
        playerNext: playerNext.current!,
        playerHold: playerHold.current!,
        botBoard: botBoard.current!,
        botNext: botNext.current!,
        botHold: botHold.current!,
        fx: fx.current!,
      },
      {
        onPlayerStats: s => setPlayerStats(s),
        onBotStats: s => setBotStats(s),
        onStage: info => setStage(info),
        onPause: () => {
          setMessage("Paused");
          setScreen("pause");
        },
        onResume: () => setScreen(null),
        onEnd: (result, stageNo, score) => {
          const current = modeRef.current;
          if (current !== "local") setBest(b => Math.max(b, score));
          setEndResult(result);
          if (current === "online") {
            // the server's "end" message fills in the details a moment later
            setMessage(result === "win" ? "You win!" : "You topped out.");
          } else if (result === "p1" || result === "p2") {
            setMessage(`${result === "p1" ? "Player 1" : "Player 2"} wins!`);
          } else if (result === "win") {
            setBotRecord(r => ({ ...r, wins: r.wins + 1 }));
            setMessage(`Stage ${stageNo} cleared! Your score: ${score}. The bot gets stronger next stage.`);
          } else if (result === "lose") {
            setBotRecord(r => ({ ...r, losses: r.losses + 1 }));
            setMessage(`The bot won stage ${stageNo}. Your score: ${score}`);
          } else {
            setMessage(`Score: ${score}`);
          }
          setScreen("end");
        },
      },
    );
    match.current = m;
    return () => {
      m.destroy();
      client.current?.close();
      client.current = null;
    };
  }, []);

  useEffect(() => { firstButton.current?.focus(); }, [screen, endResult, online.status]);

  /* ---------- online ---------- */

  const net: NetLink = {
    sendState: s => client.current?.send({ t: "state", s }),
    sendAttack: a => client.current?.send({ t: "attack", ...a }),
    sendDead: () => client.current?.send({ t: "dead" }),
  };

  function onServer(msg: ServerMsg) {
    const m = match.current;
    switch (msg.t) {
      case "hello":
        setMe(msg.user);
        setOnline(o => ({ ...o, status: "idle" }));
        break;
      case "waiting":
        setOnline(o => ({ ...o, status: msg.code ? "room" : "queue", code: msg.code, error: "" }));
        break;
      case "error":
        setOnline(o => ({ ...o, status: "idle", error: msg.message }));
        break;
      case "matched":
        setMode("online");
        setScreen("online");
        setOnline(o => ({
          ...o, status: "countdown", opponent: msg.opponent, seconds: 3, error: "",
          oppRematch: false, rematchSent: false, oppLeft: false,
        }));
        break;
      case "countdown":
        setOnline(o => ({ ...o, seconds: msg.seconds }));
        break;
      case "start":
        setOnline(o => ({ ...o, status: "playing" }));
        setScreen(null);
        m?.start("online", undefined, false, { startRows: msg.startRows, net });
        break;
      case "opp":
        m?.showOpponent(msg.s);
        break;
      case "attack":
        m?.receiveAttack(msg);
        break;
      case "end": {
        setMe(msg.you);
        setOnline(o => ({ ...o, status: "over", opponent: msg.opponent }));
        m?.endOnline(msg.result);
        setEndResult(msg.result);
        const name = msg.opponent.username;
        setMessage(
          msg.result === "win"
            ? msg.reason === "left" ? `${name} left the match. You win!` : `You beat ${name}!`
            : `${name} wins this one.`,
        );
        setScreen("end");
        break;
      }
      case "opp-rematch":
        setOnline(o => ({ ...o, oppRematch: true }));
        break;
      case "opp-left":
        setOnline(o =>
          o.status === "countdown"
            ? { ...o, status: "idle", opponent: null, error: "Your opponent left before the game started." }
            : { ...o, oppLeft: true, oppRematch: false },
        );
        break;
    }
  }
  // the socket callback always calls the latest handler
  const onServerRef = useRef(onServer);
  onServerRef.current = onServer;

  function connect() {
    client.current?.close();
    setOnline({ ...ONLINE_START });
    client.current = new OnlineClient(
      msg => onServerRef.current(msg),
      unexpected => {
        client.current = null;
        if (!unexpected) return;
        if (modeRef.current === "online") match.current?.quit();
        setOnline(o => ({ ...o, status: "closed", error: "Connection to the server was lost." }));
        setScreen("online");
      },
    );
  }

  function openOnline() {
    if (!me) {
      router.push("/signin");
      return;
    }
    setMode("online");
    setScreen("online");
    if (!client.current) connect();
  }

  function cancelWaiting() {
    client.current?.send({ t: "cancel" });
    setOnline(o => ({ ...o, status: "idle", code: null, error: "" }));
  }

  function leaveOnline() {
    client.current?.send({ t: "leave" });
    client.current?.close();
    client.current = null;
    match.current?.quit();
    setMode("bot");
    setMessage(INTRO);
    setScreen("main");
  }

  /* ---------- local games ---------- */

  const levelKey = LEVEL_KEYS.find(k => LEVELS[k].speed === speed && LEVELS[k].accuracy === accuracy);

  function play(m: Mode) {
    setMode(m);
    setScreen(null);
    match.current?.start(m, { speed, accuracy });
  }
  function nextStage() {
    setScreen(null);
    match.current?.nextStage();
  }
  function retry() {
    setScreen(null);
    match.current?.retry();
  }
  function resume() {
    match.current?.togglePause();
  }
  function toMenu() {
    if (modeRef.current === "online") return leaveOnline();
    match.current?.quit();
    setMessage(INTRO);
    setScreen("main");
  }
  function chooseLevel(k: LevelKey) {
    setSpeed(LEVELS[k].speed);
    setAccuracy(LEVELS[k].accuracy);
  }
  async function signOut() {
    client.current?.close();
    await fetch("/api/auth/signout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  const stageNo = stage?.stage ?? 1;
    const sideHold = mode === "local" || mode === "online";
  const leftName = mode === "local" ? "Player 1" : me ? flagged(me) : "You";
  const rightName =
    mode === "local" ? "Player 2"
      : mode === "online" ? flagged(online.opponent) || "Opponent"
        : `Bot ${stage ? `· speed ${stage.speed} · ${stage.accuracy}%` : ""}`;

  return (
    <div className="game-page">
      <div className="wrap">
        <section className="area">
          <div className="side">
            <div className="box">
              <h3>Hold</h3>
              <canvas ref={playerHold} width={120} height={80} />
            </div>
            <div className="box keys">
              <h3>Controls</h3>
              {mode === "local" ? (
                <>
                  <b>A / D</b> move<br />
                  <b>W</b> rotate · <b>E</b> back<br />
                  <b>S</b> soft drop<br />
                  <b>Space</b> drop<br />
                  <b>Q</b> hold<br />
                  <b>P</b> pause
                </>
              ) : (
                <>
                  <b>A / D</b> or <b>← →</b> move<br />
                  <b>S</b> or <b>↑</b> rotate<br />
                  <b>Z</b> rotate back<br />
                  <b>↓</b> soft drop<br />
                  <b>Ctrl</b> or <b>Space</b> drop<br />
                  <b>C / Shift</b> hold<br />
                  {mode === "online" ? "No pause online" : <><b>P</b> pause</>}
                </>
              )}
            </div>
          </div>
          <div className="stage">
            <div className="tag">{leftName}</div>
            <canvas ref={playerBoard} className="board" />
          </div>
          <div className="side">
            <div className="box"><h3>Next</h3><canvas ref={playerNext} width={120} height={240} /></div>
            <Stat label="Score" value={playerStats.score} />
            <Stat label="Lines" value={playerStats.lines} />
            <Stat label="Level" value={playerStats.level} />
            {mode === "bot" && <Stat label="Stage" value={stageNo} />}
            {mode === "online" ? <Stat label="Online" value={record(me)} /> : <Stat label="Best" value={Math.max(best, playerStats.score)} />}
          </div>
        </section>

        <section className="area bot">
          <div className="stage">
            <div className="tag">{rightName}</div>
            <canvas ref={botBoard} className="board" />
          </div>
          <div className="side">
            <div className="box"><h3>Next</h3><canvas ref={botNext} width={120} height={240} /></div>
            <div className={`box${sideHold ? "" : " hidden"}`}>
              <h3>Hold</h3>
              <canvas ref={botHold} width={120} height={80} />
            </div>
            <Stat label="Score" value={botStats.score} />
            <Stat label="Lines" value={botStats.lines} />
            {mode === "bot" && <Stat label="Wins" value={`${botRecord.wins} – ${botRecord.losses}`} />}
            {mode === "online" && <Stat label="Record" value={record(online.opponent)} />}
            {mode === "local" && (
              <div className="box keys">
                <h3>Player 2</h3>
                <b>← →</b> move<br />
                <b>↑</b> rotate · <b>/</b> back<br />
                <b>↓</b> soft drop<br />
                <b>Enter</b> drop<br />
                <b>Right Shift</b> hold
              </div>
            )}
          </div>
        </section>
      </div>

      <canvas ref={fx} id="fx" />

      {screen && (
        <div id="overlay">
          <h1>STACKFALL</h1>
          {screen !== "online" && <p>{message}</p>}

          {screen === "main" && (
            <div>
              <div className="row modes">
                <button ref={firstButton} onClick={() => play("bot")}>Play vs bot</button>
                <button className="alt" onClick={() => play("local")}>2 players (one keyboard)</button>
                <button onClick={openOnline}>{me ? "Play online" : "Sign in to play online"}</button>
              </div>
              <div className="settings">
                <h2>Bot level</h2>
                <div className="levels">
                  {LEVEL_KEYS.map(k => (
                    <button key={k} className={k === levelKey ? "on" : ""} onClick={() => chooseLevel(k)}>
                      {LEVELS[k].label}
                    </button>
                  ))}
                </div>
                <div className="slider">
                  <label htmlFor="speed">Speed <b>{speed} / 10</b></label>
                  <input id="speed" type="range" min={1} max={10} step={1}
                    value={speed} onChange={e => setSpeed(Number(e.target.value))} />
                </div>
                <div className="slider">
                  <label htmlFor="accuracy">Accuracy <b>{accuracy}%</b></label>
                  <input id="accuracy" type="range" min={0} max={100} step={5}
                    value={accuracy} onChange={e => setAccuracy(Number(e.target.value))} />
                </div>
              </div>
              {me ? (
                <p className="account">
                  Signed in as <b>{flagged(me)}</b> · online record {record(me)}
                  <br />
                  <Link href="/">Home</Link>
                  {isAdmin && <> · <Link href="/admin">Admin</Link></>}
                  {" · "}<button className="link" onClick={signOut}>Sign out</button>
                </p>
              ) : (
                <p className="account">
                  Playing as a guest. <Link href="/signup">Sign up</Link> or <Link href="/signin">sign in</Link> to play online.
                  <br />
                  <Link href="/">Home</Link>
                </p>
              )}
            </div>
          )}

          {screen === "online" && (
            <div className="online">
              <h2>Play online</h2>
              {online.error && <p className="error" role="alert">{online.error}</p>}

              {online.status === "connecting" && <p>Connecting…</p>}

              {online.status === "idle" && (
                <>
                  <p>Find a random opponent, or make a private room and send the code to a friend.</p>
                  <div className="row">
                    <button ref={firstButton} onClick={() => client.current?.send({ t: "quick" })}>Quick match</button>
                    <button className="alt" onClick={() => client.current?.send({ t: "create" })}>Create room</button>
                  </div>
                  <form
                    className="row join"
                    onSubmit={e => {
                      e.preventDefault();
                      if (joinCode.trim()) client.current?.send({ t: "join", code: joinCode });
                    }}
                  >
                    <label htmlFor="code" className="sr-only">Room code</label>
                    <input id="code" value={joinCode} maxLength={5} placeholder="Room code" autoComplete="off"
                      onChange={e => setJoinCode(e.target.value.toUpperCase())} />
                    <button type="submit" className="alt">Join</button>
                  </form>
                  <div className="row"><button className="alt" onClick={leaveOnline}>Back</button></div>
                </>
              )}

              {online.status === "queue" && (
                <>
                  <p className="pulse">Looking for an opponent…</p>
                  <div className="row"><button ref={firstButton} className="alt" onClick={cancelWaiting}>Cancel</button></div>
                </>
              )}

              {online.status === "room" && (
                <>
                  <p>Your room code</p>
                  <div className="code">{online.code}</div>
                  <p className="pulse">Send this code to a friend. Waiting for them to join…</p>
                  <div className="row"><button ref={firstButton} className="alt" onClick={cancelWaiting}>Cancel</button></div>
                </>
              )}

              {online.status === "countdown" && online.opponent && (
                <>
                  <p>
                    <b>{flagged(me)}</b> vs <b>{flagged(online.opponent)}</b> ({record(online.opponent)})
                  </p>
                  <div className="code">{online.seconds}</div>
                </>
              )}

              {online.status === "closed" && (
                <div className="row">
                  <button ref={firstButton} onClick={connect}>Reconnect</button>
                  <button className="alt" onClick={leaveOnline}>Back</button>
                </div>
              )}
            </div>
          )}

          {screen === "end" && (
            <>
              {mode === "online" && online.oppRematch && !online.oppLeft && (
                <p className="note">{online.opponent?.username} wants a rematch.</p>
              )}
              {mode === "online" && online.oppLeft && <p className="note">Your opponent left.</p>}
              <div className="row">
                {mode === "online" ? (
                  <button
                    ref={firstButton}
                    disabled={online.oppLeft || online.rematchSent || online.status !== "over"}
                    onClick={() => {
                      client.current?.send({ t: "rematch" });
                      setOnline(o => ({ ...o, rematchSent: true }));
                    }}
                  >
                    {online.rematchSent ? "Waiting for opponent…" : "Rematch"}
                  </button>
                ) : mode === "bot" && endResult === "win" ? (
                  <button ref={firstButton} onClick={nextStage}>Stage {stageNo + 1}</button>
                ) : (
                  <button ref={firstButton} onClick={retry}>
                    {mode === "bot" && endResult === "lose" ? `Retry stage ${stageNo}` : "Rematch"}
                  </button>
                )}
                <button className="alt" onClick={toMenu}>Menu</button>
              </div>
            </>
          )}

          {screen === "pause" && (
            <div className="row">
              <button ref={firstButton} onClick={resume}>Resume</button>
              <button className="alt" onClick={toMenu}>Quit</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="box">
      <h3>{label}</h3>
      <div className="stat">{value}</div>
    </div>
  );
}
