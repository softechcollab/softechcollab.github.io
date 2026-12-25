"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { shrinkPhoto } from "@/lib/photo";
import Avatar from "./Avatar";

async function post(url: string, body: unknown): Promise<string | null> {
  try {
    const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
    return res.ok && data?.ok ? null : data?.error || "Something went wrong. Please try again.";
  } catch {
    return "Could not reach the server. Check your connection.";
  }
}

export function PhotoForm({ username }: { username: string }) {
  const router = useRouter();
  const [preview, setPreview] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function save() {
    if (!preview) return;
    setBusy(true);
    const error = await post("/api/account/avatar", { avatar: preview });
    setBusy(false);
    setMsg(error ? { ok: false, text: error } : { ok: true, text: "Photo updated. Other players see it now." });
    if (!error) router.refresh();
  }

  return (
    <section className="me-card">
      <h2>Profile photo</h2>
      <div className="photo-row">
        <label className="avatar-drop big">
          {preview ? <img src={preview} alt="Your new profile photo" /> : <Avatar name={username} size={120} />}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="sr-only"
            aria-label="Choose a new profile photo"
            onChange={async e => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              try {
                setPreview(await shrinkPhoto(file));
                setMsg(null);
              } catch {
                setMsg({ ok: false, text: "That photo couldn’t be opened. Please try a JPEG or PNG." });
              }
            }}
          />
          <span className="photo-edit" aria-hidden="true">✎</span>
        </label>
        <div className="photo-side">
          <p className="muted">{preview ? "Happy with it? Save to use your new photo." : "Click your photo to choose a new one. It is cropped to a square."}</p>
          {preview && (
            <div className="row-btns">
              <button className="btn btn-primary" onClick={save} disabled={busy}>{busy ? "Saving…" : "Save photo"}</button>
              <button className="btn btn-ghost" onClick={() => { setPreview(""); setMsg(null); }} disabled={busy}>Cancel</button>
            </div>
          )}
          {msg && <p className={msg.ok ? "form-ok" : "form-error"} role="status">{msg.text}</p>}
        </div>
      </div>
    </section>
  );
}

export function PasswordForm() {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form)) as Record<string, string>;
    if (data.password !== data.confirm) {
      setMsg({ ok: false, text: "The two new passwords don't match." });
      return;
    }
    setBusy(true);
    const error = await post("/api/account/password", data);
    setBusy(false);
    if (error) {
      setMsg({ ok: false, text: error });
      return;
    }
    form.reset();
    setMsg({ ok: true, text: "Password changed. You were signed out on your other devices." });
  }

  return (
    <section className="me-card">
      <h2>Change password</h2>
      <form className="me-form" onSubmit={submit} noValidate>
        <label>
          Current password
          <input name="current" type="password" autoComplete="current-password" required />
        </label>
        <label>
          New password
          <input name="password" type="password" autoComplete="new-password" required minLength={8} />
          <span className="hint">At least 8 characters</span>
        </label>
        <label>
          Confirm new password
          <input name="confirm" type="password" autoComplete="new-password" required />
        </label>
        {msg && <p className={msg.ok ? "form-ok" : "form-error"} role="status">{msg.text}</p>}
        <button className="btn btn-primary" disabled={busy}>{busy ? "Saving…" : "Change password"}</button>
      </form>
    </section>
  );
}
