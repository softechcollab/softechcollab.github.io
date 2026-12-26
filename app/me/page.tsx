import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import SiteHeader from "@/components/SiteHeader";
import Avatar from "@/components/Avatar";
import { PasswordForm, PhotoForm } from "@/components/AccountForms";
import { getCurrentUser } from "@/lib/session";
import { one } from "@/lib/server/db";
import { countryName } from "@/lib/countries";
import { pointsLabel, profile } from "@/lib/server/ranking";

export const metadata: Metadata = { title: "My page · Stackfall" };

export default async function MyPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/signin");
  const [extra, prof] = await Promise.all([
    one<{ created_at: number }>("SELECT created_at FROM users WHERE id = ?", [user.id]),
    profile(user.username),
  ]);
  const points = user.wins - user.losses;
  const played = user.wins + user.losses;
  const rate = played ? Math.round((user.wins / played) * 100) : 0;
  const since = extra ? new Date(extra.created_at).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" }) : "";

  return (
    <>
      <SiteHeader user={user} />
      <main className="container me-page">
        <section className="me-hero">
          <Avatar name={user.username} size={96} />
          <div>
            <h1>{user.username}</h1>
            <p className="muted">
              {user.country ? countryName(user.country) : "No country"}
              {since && <> · Member since {since}</>}
              {user.isAdmin && <> · <span className="pill admin-pill">Admin</span></>}
            </p>
          </div>
          <Link href={`/u/${encodeURIComponent(user.username)}`} className="btn btn-ghost">See my public profile</Link>
          <Link href="/play" className="btn btn-primary">Go to the lobby</Link>
        </section>

        <dl className="stats me-stats">
          <div><dt>Rank</dt><dd><Link href="/ranking#me" className="plain">#{prof?.rank ?? "–"}</Link></dd></div>
          <div><dt>Points</dt><dd className={points < 0 ? "neg" : "pos"}>{pointsLabel(points)}</dd></div>
          <div><dt>Wins</dt><dd>{user.wins}</dd></div>
          <div><dt>Losses</dt><dd>{user.losses}</dd></div>
          <div><dt>Win rate</dt><dd>{rate}%</dd></div>
        </dl>

        <div className="me-grid">
          <PhotoForm username={user.username} />
          <PasswordForm />
        </div>
        <p className="small muted me-note">Email: {user.email ?? "–"} · Username and email can&apos;t be changed here.</p>
      </main>
    </>
  );
}
