import type { Metadata } from "next";
import { redirect } from "next/navigation";
import SiteHeader from "@/components/SiteHeader";
import AuthForm from "@/components/AuthForm";
import { getCurrentUser } from "@/lib/session";

export const metadata: Metadata = { title: "Sign in · Stackfall" };

export default async function SignInPage() {
  if (await getCurrentUser()) redirect("/play");
  return (
    <>
      <SiteHeader user={null} />
      <main className="auth-page">
        <AuthForm mode="signin" />
      </main>
    </>
  );
}
