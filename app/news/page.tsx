import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import { getCurrentUser } from "@/lib/session";
import { excerpt, listNews } from "@/lib/server/news";

export const metadata: Metadata = { title: "News · Stackfall" };

const day = (ms: number) => new Date(ms).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });

export default async function NewsPage() {
  const [user, posts] = await Promise.all([getCurrentUser(), listNews(100)]);
  return (
    <>
      <SiteHeader user={user} />
      <main className="container news-page">
        <div className="news-head">
          <p className="eyebrow">News</p>
          <h1>What&apos;s new</h1>
          {user?.isAdmin && <Link href="/admin#news" className="btn btn-ghost">✎ Write news</Link>}
        </div>

        {posts.length ? (
          <ul className="news-list">
            {posts.map((p, i) => (
              <li key={p.id} className={i === 0 ? "latest" : ""}>
                <Link href={`/news/${p.id}`} className="news-item">
                  <span className="news-meta">
                    {i === 0 && <span className="news-new">Latest</span>}
                    <time dateTime={new Date(p.createdAt).toISOString()}>{day(p.createdAt)}</time>
                  </span>
                  <span className="news-title">{p.title}</span>
                  <span className="news-excerpt">{excerpt(p.body)}</span>
                  <span className="news-more">Read more <span aria-hidden="true">→</span></span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty">No news yet. Check back soon!</p>
        )}
      </main>
    </>
  );
}
