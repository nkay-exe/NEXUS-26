import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth-shell";
import { safeNextPath } from "@/lib/security/redirect";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/modules/identity";
import { WelcomeForm } from "./welcome-form";

export const metadata: Metadata = { title: "Finish creating your account" };

function providerName(meta: Record<string, unknown> | undefined): string {
  for (const key of ["full_name", "name", "user_name", "preferred_username"]) {
    const v = meta?.[key];
    if (typeof v === "string" && v.trim()) return v.trim().slice(0, 80);
  }
  return "";
}

export default async function WelcomePage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const next = safeNextPath((await searchParams).next);
  const access = await getAccess();
  if (!access) redirect(`/login?next=${encodeURIComponent(next)}`);
  if (!access.needsOnboarding) redirect(next);

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const suggested =
    providerName(
      data?.claims?.user_metadata as Record<string, unknown> | undefined,
    ) ||
    access.display_name ||
    "";

  return (
    <AuthShell
      title="Finish creating your account"
      intro="One last step before you start learning."
    >
      <WelcomeForm next={next} displayName={suggested} />
    </AuthShell>
  );
}
