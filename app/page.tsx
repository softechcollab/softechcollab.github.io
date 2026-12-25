import Link from "next/link";
import Image from "next/image";
import player1 from "@/public/images/player-1.png";
import player2 from "@/public/images/player-2.png";
import SiteHeader from "@/components/SiteHeader";
import { getCurrentUser } from "@/lib/session";
import { leaderboard } from "@/lib/server/auth";
import { PIECES, type PieceType } from "@/lib/stackfall/constants";
import { countryName } from "@/lib/countries";

// decorative board in the hero: letters are piece colours, "." is empty
const HERO_BOARD = [
  "..........",
  "..........",
  "..........",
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

const MODES = [
  {
    icon: "🤖",
    title: "Battle the bot",
    text: "Four difficulty levels, from very easy to expert. Win a stage and the bot gets faster and sharper.",
  },
  {
    icon: "🌐",
    title: "Play online",
    text: "Quick match against a random player, or create a private room and share the code with a friend. Free account needed.",
  },
  {
    icon: "🎮",
    title: "Two players, one keyboard",
    text: "Sit side by side: one player on W A S D, the other on the arrow keys.",
  },
];

const CONTROLS: [string, string][] = [
  ["A / D or ← →", "Move"],
  ["S or ↑", "Rotate"],
  ["Z", "Rotate back"],
  ["↓", "Soft drop"],
  ["Ctrl or Space", "Drop"],
  ["C or Shift", "Hold"],
  ["P or Esc", "Pause (not online)"],
];

const colorOf = (ch: string) => (ch in PIECES ? PIECES[ch as PieceType].color : null);

export default async function Home() {
  const user = await getCurrentUser();
  const top = await leaderboard(10);

  return (
    <>
      <SiteHeader user={user} />
      <main>
        <section className="hero">
          <div className="container hero-grid">
            <div>
              <p className="eyebrow">Falling-block battles</p>
              <h1>
                Stack fast. Clear rows.<br />
                <span>Send them back.</span>
              </h1>
              <p className="lead">
                Stackfall is a head-to-head puzzle game. Every time you clear two or more rows, they fly
                across and land on your opponent&apos;s board. Last one standing wins.
              </p>
              <div className="cta">
                <Link href="/play" className="btn btn-primary btn-lg">Play now</Link>
                {!user && <Link href="/signup" className="btn btn-ghost btn-lg">Sign up to play online</Link>}
              </div>
              <p className="small muted">
                Play vs the bot or a friend on the same keyboard right away, no account needed.
                {!user && " Sign up free to play online."}
              </p>
            </div>

            <div className="hero-visual">
              <div className="hero-photo">
                <Image src={player1} alt="A player at her desk playing a falling-block game" priority
                  sizes="(max-width: 960px) 90vw, 460px" placeholder="blur" />
                <span className="live-chip"><i aria-hidden="true" /> Live matches</span>
              </div>
              <div className="mini-board" aria-hidden="true">
                {HERO_BOARD.flatMap((row, r) =>
                  row.split("").map((ch, c) => {
                    const color = colorOf(ch);
                    return <i key={`${r}-${c}`} style={color ? { background: color } : undefined} className={color ? "on" : ""} />;
                  }),
                )}
                <div className="falling">
                  <i /><i /><i /><i />
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="modes" className="section">
          <div className="container">
            <div className="section-head">
              <p className="eyebrow">Ways to play</p>
              <h2>Pick your opponent</h2>
            </div>
            <div className="cards">
              {MODES.map(m => (
                <div className="card" key={m.title}>
                  <div className="card-icon" aria-hidden="true">{m.icon}</div>
                  <h3>{m.title}</h3>
                  <p>{m.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="how" className="section alt">
          <div className="container how-grid">
            <div>
              <p className="eyebrow">How to play</p>
              <h2>Easy to learn, hard to put down</h2>
              <ol className="steps">
                <li><b>Fit the falling pieces</b> together to fill complete rows.</li>
                <li><b>Full rows clear.</b> Clear two or more at once and they fly to your opponent&apos;s board.</li>
                <li><b>Getting hit</b> pushes junk rows up from the bottom and swaps your falling piece.</li>
                <li><b>If your blocks reach the top</b>, you lose. Outlast your opponent to win.</li>
              </ol>
            </div>
            <div className="controls">
              <h3>Controls</h3>
              <table>
                <tbody>
                  {CONTROLS.map(([k, v]) => (
                    <tr key={v}><td><kbd>{k}</kbd></td><td>{v}</td></tr>
                  ))}
                </tbody>
              </table>
              <p className="small muted">Two players on one keyboard: Player 1 uses W A S D, Space and Q; Player 2 uses the arrows, Enter and Right Shift.</p>
            </div>
          </div>
        </section>

        <section className="section community">
          <div className="container community-grid">
            <div className="community-photo">
              <Image src={player2} alt="A smiling player with headphones next to her game setup"
                sizes="(max-width: 960px) 90vw, 520px" placeholder="blur" />
            </div>
            <div>
              <p className="eyebrow">Join the players</p>
              <h2>Your next rival is one click away</h2>
              <p className="lead">
                Warm up against the bot, challenge a friend on the same keyboard, then take it online.
                Every online win puts you higher on the leaderboard.
              </p>
              <ul className="checks">
                <li>Quick match finds an opponent in seconds</li>
                <li>Private rooms: share a 5-letter code with a friend</li>
                <li>Your wins and losses are saved to your account</li>
              </ul>
              <div className="cta">
                <Link href="/play" className="btn btn-primary btn-lg">Play now</Link>
                {!user && <Link href="/signup" className="btn btn-ghost btn-lg">Create free account</Link>}
              </div>
            </div>
          </div>
        </section>

        <section id="leaderboard" className="section">
          <div className="container narrow">
            <div className="section-head">
              <p className="eyebrow">Leaderboard</p>
              <h2>Top online players</h2>
            </div>
            {top.length ? (
              <table className="board-table">
                <thead>
                  <tr><th>#</th><th>Player</th><th>Country</th><th>Wins</th><th>Losses</th></tr>
                </thead>
                <tbody>
                  {top.map((u, i) => (
                    <tr key={u.id} className={user?.id === u.id ? "me" : ""}>
                      <td>{i + 1}</td><td>{u.username}</td><td>{u.country ? countryName(u.country) : "–"}</td><td>{u.wins}</td><td>{u.losses}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="empty">No online matches played yet. Be the first on the board!</p>
            )}
          </div>
        </section>

        <section className="section final">
          <div className="container center">
            <h2>Ready to drop in?</h2>
            <p className="lead">{user ? `Welcome back, ${user.username}.` : "Jump straight in, or create a free account to play online."}</p>
            <div className="cta center-cta">
              <Link href="/play" className="btn btn-primary btn-lg">Play now</Link>
              {!user && <Link href="/signup" className="btn btn-ghost btn-lg">Sign up free</Link>}
            </div>
          </div>
        </section>
      </main>
      <footer className="site-footer">
        <div className="container">
          <span>© {new Date().getFullYear()} Stackfall</span>
          <span><Link href="/#how">How to play</Link> · <Link href="/#leaderboard">Leaderboard</Link></span>
        </div>
      </footer>
    </>
  );
}
