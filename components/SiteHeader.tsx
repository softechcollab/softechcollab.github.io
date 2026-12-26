import Link from "next/link";
import type { User } from "@/lib/server/auth";
import SignOutButton from "./SignOutButton";
import Avatar from "./Avatar";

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
          <Link href="/play" className="nav-chat">Online lobby</Link>
          <Link href="/ranking" className="nav-chat">Ranking</Link>
          <Link href="/news" className="nav-chat">News</Link>
        </nav>
        <div className="nav-actions">
          {user ? (
            <>
              <Link href="/me" className="me-link" title="My page">
                <Avatar name={user.username} size={30} />
                <span className="hello"><b>{user.username}</b></span>
              </Link>
              {user.isAdmin && <Link href="/admin" className="btn btn-ghost">Admin</Link>}
              <SignOutButton />
              <Link href="/play" className="btn btn-primary">Play online</Link>
            </>
          ) : (
            <>
              <Link href="/signin" className="btn btn-ghost">Sign in</Link>
              <Link href="/signup" className="btn btn-ghost">Sign up</Link>
              <Link href="/play" className="btn btn-primary">Play online</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
