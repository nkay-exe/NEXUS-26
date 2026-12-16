import type { Metadata } from "next";
import { Card, Page } from "@/components/page";
import { SignupForm } from "./signup-form";

export const metadata: Metadata = { title: "Create account" };

export default function SignupPage() {
  return (
    <Page title="Create your account" intro="You will get an e-mail to confirm your address before you can sign in.">
      <Card>
        <SignupForm />
      </Card>
    </Page>
  );
}
