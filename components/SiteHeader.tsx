import Link from "next/link";
import type { User } from "@/lib/server/auth";
import SignOutButton from "./SignOutButton";

export default function SiteHeader({ user }: { user: User | null }) {
  return (
    <header className="site-header">
      <div className="container nav">
        <Link href="/" className="brand" aria-label="Stackfall home">
          <span className="brand-mark" aria-hidden="true"><i /><i /><i /><i /></span>
          STACKFALL
        </Link>
        <nav className="nav-links" aria-label="Main">
          <Link href="/#modes">Modes</Link>
          <Link href="/#how">How to play</Link>
          <Link href="/#leaderboard">Leaderboard</Link>
        </nav>
        <div className="nav-actions">
          {user ? (
            <>
              <span className="hello">Hi, <b>{user.username}</b></span>
              {user.isAdmin && <Link href="/admin" className="btn btn-ghost">Admin</Link>}
              <SignOutButton />
              <Link href="/play" className="btn btn-primary">Play</Link>
            </>
          ) : (
            <>
              <Link href="/signin" className="btn btn-ghost">Sign in</Link>
              <Link href="/signup" className="btn btn-ghost">Sign up</Link>
              <Link href="/play" className="btn btn-primary">Play</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
