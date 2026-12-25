import type { Metadata } from "next";
import Stackfall from "@/components/Stackfall";
import { getCurrentUser } from "@/lib/session";

export const metadata: Metadata = { title: "Play · Stackfall" };

// open to everyone: guests can play vs the bot or 2 players; online needs an account
export default async function PlayPage() {
  const user = await getCurrentUser();
  return (
    <Stackfall
      user={user ? { username: user.username, country: user.country, wins: user.wins, losses: user.losses } : null}
      isAdmin={!!user?.isAdmin}
    />
  );
}
