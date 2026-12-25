import type { Metadata } from "next";
import { redirect } from "next/navigation";
import SiteHeader from "@/components/SiteHeader";
import AuthForm from "@/components/AuthForm";
import { getCurrentUser } from "@/lib/session";
import { countryOptions } from "@/lib/countries";
import { MIN_AGE } from "@/lib/server/auth";

export const metadata: Metadata = { title: "Sign up · Stackfall" };

export default async function SignUpPage() {
  if (await getCurrentUser()) redirect("/play");
  const now = new Date();
  const maxBirthDate = new Date(Date.UTC(now.getUTCFullYear() - MIN_AGE, now.getUTCMonth(), now.getUTCDate()))
    .toISOString()
    .slice(0, 10);
  return (
    <>
      <SiteHeader user={null} />
      <main className="auth-page">
        <AuthForm mode="signup" countries={countryOptions()} maxBirthDate={maxBirthDate} />
      </main>
    </>
  );
}
