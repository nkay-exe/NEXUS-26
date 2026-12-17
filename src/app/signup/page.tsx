import type { Metadata } from "next";
import { Card, Page } from "@/components/page";
import { SocialSignIn } from "@/components/social-sign-in";
import { getEnabledOAuthProviders } from "@/modules/identity/oauth-server";
import { SignupForm } from "./signup-form";

export const metadata: Metadata = { title: "Create account" };

export default async function SignupPage() {
  const providers = await getEnabledOAuthProviders();
  return (
    <Page width="narrow" title="Create your account" intro="Continue with an account you already have, or sign up with your e-mail address.">
      <Card>
        <SocialSignIn providers={providers} />
        <SignupForm />
      </Card>
    </Page>
  );
}
