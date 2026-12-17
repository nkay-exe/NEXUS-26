import type { Metadata } from "next";
import { Page } from "@/components/page";
import { PRIVACY_NOTICE_VERSION } from "@/modules/identity";

export const metadata: Metadata = { title: "Privacy notice" };

export default function PrivacyPage() {
  return (
    <Page title="Privacy notice" intro={`Version ${PRIVACY_NOTICE_VERSION}. Draft: not yet reviewed by a lawyer.`}>
      <div className="flex flex-col gap-4 leading-relaxed">
        <p>
          NEXUS 26 is a personal project in early development. Until this notice has been reviewed and the project is
          registered with Ghana’s Data Protection Commission, only the developer and people they personally invite
          should create accounts.
        </p>
        <h2 className="text-lg font-semibold">What we collect and why</h2>
        <ul className="list-disc pl-5">
          <li>Your e-mail address and password (stored hashed by our authentication provider), to let you sign in.</li>
          <li>
            If you sign in with Google or GitHub: the name, e-mail address, profile picture link and account identifier
            that the provider shares with us, to create and sign in to your account. We never see your Google or GitHub
            password.
          </li>
          <li>Your display name, to show in the app.</li>
          <li>Your roles and your consent to this notice, to control access and show that you agreed.</li>
          <li>
            Security records (sign-ins, role changes and similar events, with the time and network address), to protect
            accounts and investigate misuse.
          </li>
        </ul>
        <h2 className="text-lg font-semibold">Who processes it</h2>
        <p>
          Supabase (database and authentication) and Vercel (web hosting) process this data on our behalf. If you choose
          to sign in with Google or GitHub, that provider also confirms who you are, under its own privacy policy. When the
          ORION tutor is added in a later phase, this notice will be updated to name the AI providers before it is used.
        </p>
        <h2 className="text-lg font-semibold">Your rights</h2>
        <p>
          You can ask to see, correct or delete your data at any time by contacting the developer. Deleting your account
          removes your profile, roles and consent records; security records are kept for the audit trail. They hold an account identifier and network address, but not your name or e-mail.
        </p>
        <h2 className="text-lg font-semibold">Retention</h2>
        <p>Retention periods for each type of data will be written down before anyone other than the developer is invited.</p>
      </div>
    </Page>
  );
}
