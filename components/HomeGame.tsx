"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { PublicUser } from "@/lib/online/protocol";
import Stackfall from "./Stackfall";

type LocalMode = "bot" | "local";
const EVENT = "stackfall:play";
const g = globalThis as unknown as { __stackfallHomeGame?: boolean };

/** opens the bot or two-player game over the first page (or goes there from other pages) */
export function PlayButton({ mode, className, style, children }: {
  mode: LocalMode;
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}) {
  const router = useRouter();
  return (
    <button
      type="button"
      className={className}
      style={style}
      onClick={() => {
        if (g.__stackfallHomeGame) window.dispatchEvent(new CustomEvent<LocalMode>(EVENT, { detail: mode }));
        else router.push(`/?play=${mode}`);
      }}
    >
      {children}
    </button>
  );
}

/** mounted once on the first page; shows the game full screen when a PlayButton is pressed */
export default function HomeGame({ user, isAdmin }: { user: PublicUser | null; isAdmin: boolean }) {
  const [open, setOpen] = useState<LocalMode | null>(null);

  useEffect(() => {
    g.__stackfallHomeGame = true;
    const onPlay = (e: Event) => setOpen((e as CustomEvent<LocalMode>).detail);
    window.addEventListener(EVENT, onPlay);
    // links like /?play=bot open the game straight away
    const q = new URLSearchParams(window.location.search).get("play");
    if (q === "bot" || q === "local") {
      setOpen(q);
      window.history.replaceState(null, "", window.location.pathname);
    }
    return () => {
      g.__stackfallHomeGame = false;
      window.removeEventListener(EVENT, onPlay);
    };
  }, []);

  // no page scrolling behind the game
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [open]);

  if (!open) return null;
  return (
    <div className="home-game" role="dialog" aria-modal="true" aria-label="Stackfall game">
      <Stackfall key={open} user={user} isAdmin={isAdmin} variant="home" autoStart={open} onClose={() => setOpen(null)} />
    </div>
  );
}
