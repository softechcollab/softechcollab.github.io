import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import SiteHeader from "@/components/SiteHeader";
import AdminActions from "@/components/AdminActions";
import NewsAdmin from "@/components/NewsAdmin";
import { listNews } from "@/lib/server/news";
import { getCurrentUser } from "@/lib/session";
import { listUsers, liveStats, recentMatches, totals } from "@/lib/server/admin";
import { countryName } from "@/lib/countries";

export const metadata: Metadata = { title: "Admin · Stackfall" };

const date = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const dateTime = (ms: number) => new Date(ms).toISOString().slice(0, 16).replace("T", " ") + " UTC";

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const me = await getCurrentUser();
  if (!me) redirect("/signin");
  if (!me.isAdmin) redirect("/");

  const { q = "" } = await searchParams;
  const [t, users, matches, news] = await Promise.all([totals(), listUsers(q), recentMatches(), listNews(100)]);
  const live = liveStats();

  return (
    <>
      <SiteHeader user={me} />
      <main className="admin container">
        <div className="admin-head">
          <h1>Admin</h1>
          <Link href={q ? `/admin?q=${encodeURIComponent(q)}` : "/admin"} className="btn btn-ghost">Refresh</Link>
        </div>

        <section className="stat-grid" aria-label="Overview">
          <Stat label="Players connected" value={live ? live.connected : "–"} note="right now" />
          <Stat label="Matches in progress" value={live ? live.playing : "–"} note={live ? `${live.queue} in quick match queue · ${live.waiting} rooms waiting` : "server not running live"} />
          <Stat label="Accounts" value={t.users} note={`${t.newThisWeek} new this week · ${t.banned} banned`} />
          <Stat label="Online matches" value={t.matches} note={`${t.matchesThisWeek} this week`} />
        </section>

        <NewsAdmin posts={news.map(n => ({ id: n.id, title: n.title, body: n.body, author: n.author, createdAt: n.createdAt }))} />

        <section className="admin-card">
          <div className="admin-card-head">
            <h2>Users</h2>
            <form className="admin-search" action="/admin">
              <label htmlFor="q" className="sr-only">Search users</label>
              <input id="q" name="q" defaultValue={q} placeholder="Search name, email or country code" />
              <button type="submit" className="btn btn-ghost">Search</button>
            </form>
          </div>
          <div className="table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>User</th><th>Email</th><th>Country</th><th>Age</th><th>W–L</th><th>Joined</th><th>Status</th><th><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {users.map(u => (
                  <tr key={u.id} className={u.banned ? "banned" : ""}>
                    <td><b>{u.username}</b></td>
                    <td>{u.email ?? "–"}</td>
                    <td>{u.country ? countryName(u.country) : "–"}</td>
                    <td>{u.age ?? "–"}</td>
                    <td>{u.wins}–{u.losses}</td>
                    <td>{date(u.createdAt)}</td>
                    <td>
                      {u.isAdmin && <span className="pill admin-pill">{u.owner ? "Owner" : "Admin"}</span>}
                      {u.banned && <span className="pill ban-pill">Banned</span>}
                      {!u.isAdmin && !u.banned && <span className="muted">Active</span>}
                    </td>
                    <td>
                      {u.id === me.id ? <span className="muted small">You</span> : u.owner ? <span className="muted small">Owner</span> : <AdminActions user={u} />}
                    </td>
                  </tr>
                ))}
                {!users.length && (
                  <tr><td colSpan={8} className="muted center">No users found.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="admin-card">
          <div className="admin-card-head"><h2>Recent online matches</h2></div>
          <div className="table-wrap">
            <table className="admin-table">
              <thead><tr><th>Winner</th><th>Loser</th><th>How it ended</th><th>When</th></tr></thead>
              <tbody>
                {matches.map(m => (
                  <tr key={m.id}>
                    <td>{m.winner ?? <span className="muted">deleted user</span>}</td>
                    <td>{m.loser ?? <span className="muted">deleted user</span>}</td>
                    <td>{m.reason === "left" ? "Opponent left" : "Topped out"}</td>
                    <td>{dateTime(m.endedAt)}</td>
                  </tr>
                ))}
                {!matches.length && <tr><td colSpan={4} className="muted center">No matches yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </>
  );
}

function Stat({ label, value, note }: { label: string; value: number | string; note: string }) {
  return (
    <div className="admin-stat">
      <div className="admin-stat-label">{label}</div>
      <div className="admin-stat-value">{value}</div>
      <div className="admin-stat-note">{note}</div>
    </div>
  );
}
