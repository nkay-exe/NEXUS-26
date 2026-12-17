import type { Metadata } from "next";
import Link from "next/link";
import { Card, Page } from "@/components/page";
import { safeNextPath } from "@/lib/security/redirect";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/modules/identity";
import { ChallengeForm, EnrollForm } from "./mfa-forms";

export const metadata: Metadata = { title: "Two-step verification" };

export default async function MfaPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNextPath((await searchParams).next);
  const access = await requireUser("/auth/mfa");
  const supabase = await createClient();
  const { data: factors } = await supabase.auth.mfa.listFactors();
  const verified = factors?.totp?.[0];

  if (access.aal === "aal2") {
    return (
      <Page width="narrow" title="Two-step verification is on">
        <Card>
          <p>This session is verified with your authenticator app.</p>
          <Link href={next} className="link">
            Continue
          </Link>
        </Card>
      </Page>
    );
  }

  if (verified) {
    return (
      <Page width="narrow" title="Enter your verification code" intro="Open your authenticator app and enter the current code for NEXUS 26.">
        <Card>
          <ChallengeForm factorId={verified.id} next={next} />
        </Card>
      </Page>
    );
  }

  return (
    <Page
      width="narrow"
      title="Set up two-step verification"
      intro={
        access.mfa_required
          ? "Your account has staff rights, which only work after two-step verification. Set it up once; you will enter a code each time you sign in."
          : "Add a second step to your sign-in for extra protection."
      }
    >
      <Card>
        <EnrollForm next={next} />
      </Card>
    </Page>
  );
}
