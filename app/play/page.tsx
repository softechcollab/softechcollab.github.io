import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Stackfall from "@/components/Stackfall";
import { getCurrentUser } from "@/lib/session";

export const metadata: Metadata = { title: "Online lobby · Stackfall" };

// online only: players, challenges, chat and matches. The bot and 2-player games are on the first page.
export default async function PlayPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/signin");
  return (
    <Stackfall
      variant="online"
      user={{ username: user.username, country: user.country, wins: user.wins, losses: user.losses }}
      isAdmin={user.isAdmin}
    />
  );
}
