"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

type Post = { id: number; title: string; body: string; author: string; createdAt: number };

const TITLE_MAX = 120;
const BODY_MAX = 10_000;
const when = (ms: number) => new Date(ms).toISOString().slice(0, 16).replace("T", " ") + " UTC";

async function call(url: string, method: string, body?: unknown): Promise<string | null> {
  try {
    const res = await fetch(url, {
      method,
      headers: body ? { "content-type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
    return res.ok && data?.ok ? null : data?.error || "Something went wrong.";
  } catch {
    return "Could not reach the server.";
  }
}

function NewsForm({ initial, submitLabel, onSubmit, onCancel }: {
  initial?: { title: string; body: string };
  submitLabel: string;
  onSubmit: (title: string, body: string) => Promise<string | null>;
  onCancel?: () => void;
}) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [body, setBody] = useState(initial?.body ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const err = await onSubmit(title, body);
    setBusy(false);
    if (err) setError(err);
    else if (!initial) { setTitle(""); setBody(""); }
  }

  return (
    <form className="news-form" onSubmit={submit}>
      <label>
        Title
        <input value={title} onChange={e => setTitle(e.target.value)} maxLength={TITLE_MAX} required placeholder="e.g. Weekend tournament this Saturday!" />
      </label>
      <label>
        Text
        <textarea value={body} onChange={e => setBody(e.target.value)} maxLength={BODY_MAX} required rows={6}
          placeholder="Write the full news here. Leave an empty line between paragraphs." />
        <span className="hint">{body.length.toLocaleString("en-US")} / {BODY_MAX.toLocaleString("en-US")}</span>
      </label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="row-btns">
        <button className="btn btn-primary" disabled={busy || title.trim().length < 3 || !body.trim()}>{busy ? "Saving…" : submitLabel}</button>
        {onCancel && <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={busy}>Cancel</button>}
      </div>
    </form>
  );
}

export default function NewsAdmin({ posts }: { posts: Post[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<number | null>(null);
  const [sent, setSent] = useState("");

  return (
    <section className="admin-card" id="news">
      <div className="admin-card-head">
        <h2>News</h2>
        <Link href="/news" className="btn btn-ghost">View news page</Link>
      </div>

      <div className="news-admin-grid">
        <div>
          <h3 className="news-admin-sub">Publish news</h3>
          <p className="small muted">Everyone can read it at /news. Players in the online lobby see it in the chat right away.</p>
          <NewsForm
            submitLabel="📢 Publish to everyone"
            onSubmit={async (title, body) => {
              const err = await call("/api/admin/news", "POST", { title, body });
              if (!err) { setSent(`Published: “${title.trim()}”`); router.refresh(); }
              return err;
            }}
          />
          {sent && <p className="form-ok" role="status">{sent}</p>}
        </div>

        <div>
          <h3 className="news-admin-sub">Published ({posts.length})</h3>
          <ul className="news-admin-list">
            {posts.map(p => (
              <li key={p.id}>
                {editing === p.id ? (
                  <NewsForm
                    initial={{ title: p.title, body: p.body }}
                    submitLabel="Save changes"
                    onCancel={() => setEditing(null)}
                    onSubmit={async (title, body) => {
                      const err = await call(`/api/admin/news/${p.id}`, "PUT", { title, body });
                      if (!err) { setEditing(null); router.refresh(); }
                      return err;
                    }}
                  />
                ) : (
                  <>
                    <div className="news-admin-info">
                      <Link href={`/news/${p.id}`}><b>{p.title}</b></Link>
                      <small className="muted">{when(p.createdAt)} · by {p.author}</small>
                    </div>
                    <div className="admin-actions">
                      <button onClick={() => setEditing(p.id)}>Edit</button>
                      <button
                        className="danger"
                        onClick={async () => {
                          if (!confirm(`Delete “${p.title}”?`)) return;
                          const err = await call(`/api/admin/news/${p.id}`, "DELETE");
                          if (err) alert(err);
                          else router.refresh();
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  </>
                )}
              </li>
            ))}
            {!posts.length && <li className="muted">No news yet.</li>}
          </ul>
        </div>
      </div>
    </section>
  );
}
