import Link from "next/link";
import Image from "next/image";
import player1 from "@/public/images/player-1.png";
import SiteHeader from "@/components/SiteHeader";
import HomeGame, { PlayButton } from "@/components/HomeGame";
import { getCurrentUser } from "@/lib/session";
import { liveStats, totals } from "@/lib/server/admin";
import { PIECES, type PieceType } from "@/lib/stackfall/constants";

// decorative board in the hero: letters are piece colours, "." is empty
const HERO_BOARD = [
  "..........",
  "..........",
  "..........",
  "..........",
  "..........",
  "..........",
  "......O...",
  "L....OO...",
  "L.JJ.OOI..",
  "LLJTTT.I.Z",
  "SSJ.T.ZI.Z",
  ".SSIIIIZZZ",
  "TTTLLLJJSS",
];

// tiny piece icons for the mode cards (rows of 4, "#" = block)
const SHAPES: Record<string, string[]> = {
  T: [".#..", "###."],
  I: ["####"],
  S: [".##.", "##.."],
};

const MODES = [
  {
    piece: "I" as PieceType,
    tag: "● Live",
    title: "Play online",
    text: "See who’s online, challenge a player, chat in the lobby, or use quick match and room codes.",
    play: null,
    action: "Find a match",
  },
  {
    piece: "T" as PieceType,
    tag: "No account",
    title: "Battle the bot",
    text: "Four levels from very easy to expert. Win a stage and the bot gets faster and sharper.",
    play: "bot" as const,
    action: "Play the bot",
  },
  {
    piece: "S" as PieceType,
    tag: "No account",
    title: "Two players, one keyboard",
    text: "Sit side by side. One player on W A S D, the other on the arrow keys. Loser buys snacks.",
    play: "local" as const,
    action: "Play together",
  },
];

const colorOf = (ch: string) => (ch in PIECES ? PIECES[ch as PieceType].color : null);
const fmt = (n: number) => n.toLocaleString("en-US");

function PieceIcon({ type }: { type: PieceType }) {
  return (
    <span className="piece-icon" aria-hidden="true" style={{ ["--piece" as string]: PIECES[type].color }}>
      {SHAPES[type].flatMap((row, r) =>
        row.split("").map((ch, c) => <i key={`${r}-${c}`} className={ch === "#" ? "on" : ""} />),
      )}
    </span>
  );
}

export default async function Home() {
  const user = await getCurrentUser();
  const t = await totals();
  const live = liveStats();

  return (
    <>
      <SiteHeader user={user} />
      <HomeGame
        user={user ? { username: user.username, country: user.country, wins: user.wins, losses: user.losses } : null}
        isAdmin={!!user?.isAdmin}
      />
      <main className="home">
        {/* ---------- hero ---------- */}
        <section className="hero">
          <div className="hero-rain" aria-hidden="true">
            {["I", "O", "T", "S", "Z", "J", "L", "T"].map((p, i) => (
              <i key={i} style={{ ["--c" as string]: PIECES[p as PieceType].color, ["--i" as string]: i }} />
            ))}
          </div>
          <div className="container hero-grid">
            <div className="hero-copy">
              <p className="eyebrow"><span className="dot" aria-hidden="true" /> Head-to-head falling-block battles</p>
              <h1>
                Welcome to<br />
                <span className="grad">our page!</span>
              </h1>
              <p className="lead">
                We&rsquo;re so happy to have you here. Make yourself comfortable, share your thoughts,
                enjoy every moment, and don&rsquo;t be shy. We hope this little corner brings a smile to
                your face and a little warmth to your heart.
              </p>
              <div className="cta">
                <Link href="/play" className="btn btn-primary btn-lg btn-online"><span className="live-dot" aria-hidden="true" /> Play online</Link>
                <PlayButton mode="bot" className="btn btn-ghost btn-lg">▶ Play vs bot</PlayButton>
                <PlayButton mode="local" className="btn btn-ghost btn-lg">2 players</PlayButton>
              </div>
              <p className="small muted">
                Play online with real players and chat in the lobby. Want to warm up? The bot and 2-player mode need no account.
              </p>

              <dl className="stats">
                <div><dt>Online now</dt><dd>{fmt(live?.connected ?? 0)}</dd></div>
                <div><dt>Players</dt><dd>{fmt(t.users)}</dd></div>
                <div><dt>Matches played</dt><dd>{fmt(t.matches)}</dd></div>
              </dl>
            </div>

            <div className="hero-visual">
              <div className="glow" aria-hidden="true" />
              <div className="hero-photo">
                <Image src={player1} alt="A player at her desk playing a falling-block game" priority
                  sizes="(max-width: 960px) 90vw, 480px" placeholder="blur" />
                <span className="live-chip"><i aria-hidden="true" /> {live?.playing ? `${live.playing} playing now` : "Live matches"}</span>
              </div>
              <div className="mini-board" aria-hidden="true">
                {HERO_BOARD.flatMap((row, r) =>
                  row.split("").map((ch, c) => {
                    const color = colorOf(ch);
                    return <i key={`${r}-${c}`} style={color ? { background: color } : undefined} className={color ? "on" : ""} />;
                  }),
                )}
                <div className="falling"><i /><i /><i /><i /></div>
              </div>
              <div className="combo" aria-hidden="true">
                <b>DOUBLE!</b>
                <span>+2 rows sent →</span>
              </div>
            </div>
          </div>
        </section>

        {/* ---------- modes ---------- */}
        <section id="modes" className="section">
          <div className="container">
            <div className="section-head">
              <p className="eyebrow">Ways to play</p>
              <h2>Pick your opponent</h2>
            </div>
            <div className="modes">
              {MODES.map(m => {
                const inner = (
                  <>
                    <span className="mode-top">
                      <PieceIcon type={m.piece} />
                      <span className="tag">{m.tag}</span>
                    </span>
                    <span className="mode-title">{m.title}</span>
                    <span className="mode-text">{m.text}</span>
                    <span className="mode-go">{m.action} <span aria-hidden="true">→</span></span>
                  </>
                );
                const style = { ["--accent" as string]: PIECES[m.piece].color };
                return m.play ? (
                  <PlayButton key={m.title} mode={m.play} className="mode" style={style}>{inner}</PlayButton>
                ) : (
                  <Link key={m.title} href="/play" className="mode featured" style={style}>{inner}</Link>
                );
              })}
            </div>
          </div>
        </section>

        {/* ---------- final CTA ---------- */}
        <section className="section">
          <div className="container">
            <div className="final">
              <h2>Ready to drop in?</h2>
              <p className="lead">{user ? `Welcome back, ${user.username}. Your rivals are waiting.` : "Jump straight in, or create a free account to play online."}</p>
              <div className="cta center-cta">
                <Link href="/play" className="btn btn-dark btn-lg">Play online</Link>
                <PlayButton mode="bot" className="btn btn-outline-dark btn-lg">▶ Play vs bot</PlayButton>
              </div>
            </div>
          </div>
        </section>
      </main>
      <footer className="site-footer">
        <div className="container">
          <span>© {new Date().getFullYear()} Stackfall</span>
          <span><Link href="/#modes">Modes</Link> · <Link href="/play">Play online</Link></span>
        </div>
      </footer>
    </>
  );
}
