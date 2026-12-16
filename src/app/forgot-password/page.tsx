import type { Metadata } from "next";
import { Card, Page } from "@/components/page";
import { ForgotForm } from "./forgot-form";

export const metadata: Metadata = { title: "Reset password" };

export default function ForgotPasswordPage() {
  return (
    <Page title="Reset your password" intro="We will e-mail you a link that works once and expires in one hour.">
      <Card>
        <ForgotForm />
      </Card>
    </Page>
  );
}
