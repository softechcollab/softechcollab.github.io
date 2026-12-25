"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { shrinkPhoto } from "@/lib/photo";

type Country = { code: string; name: string };

export default function AuthForm({
  mode,
  countries = [],
  maxBirthDate,
}: {
  mode: "signin" | "signup";
  countries?: Country[];
  /** latest allowed date of birth (YYYY-MM-DD) */
  maxBirthDate?: string;
}) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [avatar, setAvatar] = useState("");
  const signup = mode === "signup";

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    if (signup && !avatar) {
      setError("Please add a profile photo.");
      return;
    }
    if (signup) data.avatar = avatar;
    if (signup && data.password !== data.confirm) {
      setError("The two passwords don't match.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(data),
      });
      const body = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (!res.ok || !body?.ok) {
        setError(body?.error || "Something went wrong. Please try again.");
        setBusy(false);
        return;
      }
      router.push("/play");
      router.refresh();
    } catch {
      setError("Could not reach the server. Check your connection.");
      setBusy(false);
    }
  }

  return (
    <form className="auth-card" onSubmit={submit} noValidate>
      <h1>{signup ? "Create your account" : "Welcome back"}</h1>
      <p className="muted">
        {signup ? "An account lets you play online, challenge other players and chat." : "Sign in to play online."}
      </p>

      {signup ? (
        <>
          <div className="avatar-pick">
            <label className={`avatar-drop${avatar ? " has" : ""}`}>
              {avatar ? <img src={avatar} alt="Your profile photo" /> : <span aria-hidden="true">📷</span>}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="sr-only"
                aria-label="Profile photo"
                onChange={async e => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  try {
                    setAvatar(await shrinkPhoto(file));
                    setError("");
                  } catch {
                    setError("That photo couldn’t be opened. Please try a JPEG or PNG.");
                  }
                }}
              />
            </label>
            <div>
              <b>Profile photo <span className="req">(required)</span></b>
              <span className="hint">{avatar ? "Looks good! Click the photo to change it." : "Click the circle to choose a photo. Other players see it next to your name."}</span>
            </div>
          </div>
          <label>
            Username
            <input name="username" autoComplete="username" required minLength={3} maxLength={20}
              pattern="[A-Za-z0-9_]{3,20}" autoFocus />
            <span className="hint">3–20 letters, numbers or _ · shown to other players</span>
          </label>
          <label>
            Email
            <input name="email" type="email" autoComplete="email" required maxLength={254} />
          </label>
          <div className="field-row">
            <label>
              Country
              <select name="country" required defaultValue="">
                <option value="" disabled>Choose…</option>
                {countries.map(c => (
                  <option key={c.code} value={c.code}>{c.name}</option>
                ))}
              </select>
            </label>
            <label>
              Date of birth
              <input name="birthDate" type="date" required max={maxBirthDate} autoComplete="bday" />
            </label>
          </div>
        </>
      ) : (
        <label>
          Username or email
          <input name="login" autoComplete="username" required autoFocus />
        </label>
      )}

      <label>
        Password
        <input name="password" type="password" required minLength={signup ? 8 : 1}
          autoComplete={signup ? "new-password" : "current-password"} />
        {signup && <span className="hint">At least 8 characters</span>}
      </label>
      {signup && (
        <label>
          Confirm password
          <input name="confirm" type="password" required autoComplete="new-password" />
        </label>
      )}

      {error && <p className="form-error" role="alert">{error}</p>}

      <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
        {busy ? "Please wait…" : signup ? "Sign up" : "Sign in"}
      </button>

      <p className="switch">
        {signup ? (
          <>Already have an account? <Link href="/signin">Sign in</Link></>
        ) : (
          <>New to Stackfall? <Link href="/signup">Create an account</Link></>
        )}
      </p>
      <p className="switch small">
        <Link href="/">Or play vs the bot without an account</Link>
      </p>
    </form>
  );
}
