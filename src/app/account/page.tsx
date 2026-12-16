import type { Metadata } from "next";
import Link from "next/link";
import { Card, Page } from "@/components/page";
import { ROLE_LABELS, requireUser } from "@/modules/identity";
import { DisplayNameForm } from "./account-forms";

export const metadata: Metadata = { title: "Account" };

export default async function AccountPage() {
  const access = await requireUser("/account");
  return (
    <Page title="Your account">
      <Card>
        <h2 className="font-semibold">Profile</h2>
        <DisplayNameForm current={access.display_name ?? ""} />
      </Card>
      <Card>
        <h2 className="font-semibold">Security</h2>
        <p>
          Roles: {access.roles.map((r) => ROLE_LABELS[r]).join(", ") || "none"}.{" "}
          Two-step verification for this session: {access.aal === "aal2" ? "verified" : "not verified"}.
        </p>
        {access.needsMfa ? (
          <p className="text-danger">Your staff rights are inactive until you complete two-step verification.</p>
        ) : null}
        <div className="flex flex-wrap gap-4">
          <Link href="/auth/mfa?next=/account" className="text-accent hover:underline">
            Two-step verification
          </Link>
          <Link href="/account/password" className="text-accent hover:underline">
            Change password
          </Link>
        </div>
      </Card>
    </Page>
  );
}
