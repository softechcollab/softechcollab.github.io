import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import SiteHeader from "@/components/SiteHeader";
import Avatar from "@/components/Avatar";
import { getCurrentUser } from "@/lib/session";
import { pointsLabel, profile } from "@/lib/server/ranking";
import { countryName } from "@/lib/countries";

type Props = { params: Promise<{ name: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const name = decodeURIComponent((await params).name);
  return { title: `${name} · Stackfall` };
}

export default async function ProfilePage({ params }: Props) {
  const name = decodeURIComponent((await params).name).slice(0, 40);
  const [user, p] = await Promise.all([getCurrentUser(), profile(name)]);
  if (!p) notFound();
  const self = user?.username === p.username;
  const played = p.wins + p.losses;
  const since = new Date(p.createdAt).toLocaleDateString("en-US", { year: "numeric", month: "long" });

  return (
    <>
      <SiteHeader user={user} />
      <main className="container profile-page">
        <section className="profile-card">
          <Avatar name={p.username} size={128} />
          <h1>{p.username} {p.isAdmin && <span className="pill admin-pill">Admin</span>}</h1>
          <dl className="profile-facts">
            <div><dt>Country</dt><dd>{p.country ? countryName(p.country) : "–"}</dd></div>
            <div><dt>Age</dt><dd>{p.age ?? "–"}</dd></div>
            <div><dt>Member since</dt><dd>{since}</dd></div>
          </dl>
          <dl className="stats profile-stats">
            <div><dt>Rank</dt><dd>#{p.rank}</dd></div>
            <div><dt>Points</dt><dd className={p.points < 0 ? "neg" : "pos"}>{pointsLabel(p.points)}</dd></div>
            <div><dt>Wins</dt><dd>{p.wins}</dd></div>
            <div><dt>Losses</dt><dd>{p.losses}</dd></div>
          </dl>
          <p className="muted small">{played} online {played === 1 ? "match" : "matches"} played</p>
          <div className="row-btns center-row">
            {self ? (
              <Link href="/me" className="btn btn-primary">Edit my page</Link>
            ) : user ? (
              <Link href={`/play?dm=${encodeURIComponent(p.username)}`} className="btn btn-primary">💬 Send a message</Link>
            ) : (
              <Link href="/signin" className="btn btn-primary">Sign in to send a message</Link>
            )}
            <Link href="/ranking" className="btn btn-ghost">Ranking</Link>
          </div>
        </section>
      </main>
    </>
  );
}
