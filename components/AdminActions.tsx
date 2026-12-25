"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { AdminAction, AdminUser } from "@/lib/server/admin";

const CONFIRM: Partial<Record<AdminAction, (name: string) => string>> = {
  ban: n => `Ban ${n}? They will be signed out and can't sign in until unbanned.`,
  delete: n => `Delete ${n}'s account permanently? This can't be undone.`,
  "make-admin": n => `Give ${n} admin rights? They will be able to ban and delete users.`,
};

export default function AdminActions({ user }: { user: AdminUser }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function run(action: AdminAction) {
    const ask = CONFIRM[action];
    if (ask && !window.confirm(ask(user.username))) return;
    setBusy(true);
    setError("");
    const res = await fetch(`/api/admin/users/${user.id}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const body = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
    setBusy(false);
    if (!res.ok || !body?.ok) {
      setError(body?.error || "Failed");
      return;
    }
    router.refresh();
  }

  return (
    <div className="admin-actions">
      {user.banned
        ? <button disabled={busy} onClick={() => run("unban")}>Unban</button>
        : <button disabled={busy} onClick={() => run("ban")}>Ban</button>}
      {user.isAdmin
        ? <button disabled={busy} onClick={() => run("remove-admin")}>Remove admin</button>
        : <button disabled={busy} onClick={() => run("make-admin")}>Make admin</button>}
      <button disabled={busy} className="danger" onClick={() => run("delete")}>Delete</button>
      {error && <span className="form-error small">{error}</span>}
    </div>
  );
}
