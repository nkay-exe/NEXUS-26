import type { Metadata } from "next";
import { Card, Page } from "@/components/page";
import { requireUser } from "@/modules/identity";
import { PasswordForm } from "../account-forms";

export const metadata: Metadata = { title: "Change password" };

export default async function PasswordPage() {
  await requireUser("/account/password");
  return (
    <Page width="narrow" title="Change your password">
      <Card>
        <PasswordForm />
      </Card>
    </Page>
  );
}
