import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import SiteHeader from "@/components/SiteHeader";
import { getCurrentUser } from "@/lib/session";
import { excerpt, getNews } from "@/lib/server/news";

type Props = { params: Promise<{ id: string }> };

const day = (ms: number) => new Date(ms).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = await getNews(Number((await params).id));
  return post ? { title: `${post.title} · Stackfall news`, description: excerpt(post.body, 160) } : { title: "News · Stackfall" };
}

export default async function NewsDetail({ params }: Props) {
  const [user, post] = await Promise.all([getCurrentUser(), getNews(Number((await params).id))]);
  if (!post) notFound();
  const edited = post.updatedAt - post.createdAt > 60_000;

  return (
    <>
      <SiteHeader user={user} />
      <main className="container news-page">
        <Link href="/news" className="back-link">← All news</Link>
        <article className="news-article">
          <p className="news-meta">
            <time dateTime={new Date(post.createdAt).toISOString()}>{day(post.createdAt)}</time>
            {" · "}by {post.author}
            {edited && <> · updated {day(post.updatedAt)}</>}
          </p>
          <h1>{post.title}</h1>
          <div className="news-body">
            {post.body.split(/\n\s*\n/).map((para, i) => <p key={i}>{para}</p>)}
          </div>
        </article>
        <div className="news-foot">
          <Link href="/news" className="btn btn-ghost">← All news</Link>
          <Link href="/play" className="btn btn-primary">Play online</Link>
          {user?.isAdmin && <Link href="/admin#news" className="btn btn-ghost">✎ Edit in admin</Link>}
        </div>
      </main>
    </>
  );
}
