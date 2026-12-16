import Link from "next/link";
import { Page } from "@/components/page";

export default function Home() {
  return (
    <Page
      title="NEXUS 26"
      intro="An engineering learning platform for Network Engineering and Systems & Infrastructure Engineering."
    >
      <p>
        This is an early build. Accounts, roles, multi-factor sign-in for staff and the audit log work today. Courses,
        the ORION tutor, simulations and the Engineering Passport arrive in later phases and are not available yet.
      </p>
      <div className="flex gap-3">
        <Link href="/signup" className="rounded-md bg-accent px-4 py-2 font-medium text-accent-contrast">
          Create account
        </Link>
        <Link href="/login" className="rounded-md border border-line px-4 py-2 font-medium">
          Sign in
        </Link>
      </div>
    </Page>
  );
}
