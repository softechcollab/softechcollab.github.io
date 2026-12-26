import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import Avatar from "@/components/Avatar";
import { getCurrentUser } from "@/lib/session";
import { pointsLabel, ranking } from "@/lib/server/ranking";
import { countryName } from "@/lib/countries";

export const metadata: Metadata = { title: "Ranking · Stackfall" };

export default async function RankingPage() {
  const [user, rows] = await Promise.all([getCurrentUser(), ranking()]);
  const mine = user ? rows.find(r => r.username === user.username) : undefined;
  const podium = rows.slice(0, 3);

  return (
    <>
      <SiteHeader user={user} />
      <main className="container rank-page">
        <div className="news-head">
          <p className="eyebrow">Ranking</p>
          <h1>Player ranking</h1>
        </div>
        <p className="muted rank-rule">
          Points from online matches: <b className="pos">win +1</b> · <b className="neg">loss −1</b>.
          Equal points: more wins ranks higher.
        </p>

        {mine ? (
          <a href="#me" className="my-rank">
            <Avatar name={mine.username} size={52} />
            <span className="my-rank-text">
              <small>Your rank</small>
              <b>#{mine.rank} <span className="muted">of {rows.length}</span></b>
            </span>
            <span className="my-rank-stat"><small>Points</small><b className={mine.points < 0 ? "neg" : "pos"}>{pointsLabel(mine.points)}</b></span>
            <span className="my-rank-stat"><small>Wins</small><b>{mine.wins}</b></span>
            <span className="my-rank-stat"><small>Losses</small><b>{mine.losses}</b></span>
            <span className="my-rank-go">Show me in the table ↓</span>
          </a>
        ) : !user ? (
          <p className="my-rank guest"><Link href="/signin">Sign in</Link> or <Link href="/signup">sign up</Link> to get your own rank.</p>
        ) : null}

        {podium.length > 0 && (
          <div className="rank-podium">
            {podium.map(r => (
              <Link key={r.username} href={`/u/${encodeURIComponent(r.username)}`} className={`rank-place p${r.rank}`}>
                <span className="rank-medal">{r.rank}</span>
                <Avatar name={r.username} size={r.rank === 1 ? 72 : 60} />
                <b>{r.username}</b>
                <small className="muted">{r.country ? countryName(r.country) : " "}</small>
                <span className={r.points < 0 ? "neg" : "pos"}>{pointsLabel(r.points)} pts</span>
              </Link>
            ))}
          </div>
        )}

        {rows.length ? (
          <div className="table-wrap">
            <table className="rank-table">
              <thead>
                <tr><th>#</th><th>Player</th><th>Country</th><th>Wins</th><th>Losses</th><th>Points</th></tr>
              </thead>
              <tbody>
                {rows.map(r => {
                  const me = r.username === user?.username;
                  return (
                    <tr key={r.username} id={me ? "me" : undefined} className={me ? "me" : ""}>
                      <td className="rank-n">{r.rank}</td>
                      <td>
                        <Link href={`/u/${encodeURIComponent(r.username)}`} className="rank-player">
                          <Avatar name={r.username} size={32} />
                          <span>{r.username}</span>
                          {me && <span className="you-tag">You</span>}
                        </Link>
                      </td>
                      <td>{r.country ? countryName(r.country) : "–"}</td>
                      <td>{r.wins}</td>
                      <td>{r.losses}</td>
                      <td className={r.points < 0 ? "neg" : r.points > 0 ? "pos" : ""}><b>{pointsLabel(r.points)}</b></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="empty">No players yet.</p>
        )}
      </main>
    </>
  );
}
