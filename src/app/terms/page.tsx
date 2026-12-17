import type { Metadata } from "next";
import Link from "next/link";
import { Page } from "@/components/page";

export const metadata: Metadata = { title: "Terms of use" };

export default function TermsPage() {
  return (
    <Page title="Terms of use" intro="Version 0.1-draft. Draft: not yet reviewed by a lawyer.">
      <div className="flex flex-col gap-4 leading-relaxed">
        <p>
          NEXUS 26 is a personal learning project in early development. By creating an account or signing in, including
          with Google or GitHub, you agree to these terms.
        </p>

        <h2 className="text-lg font-semibold">Who can use it</h2>
        <p>You must be 18 or older. Until the project is ready for the public, accounts are for invited people only.</p>

        <h2 className="text-lg font-semibold">Your account</h2>
        <ul className="list-disc pl-5">
          <li>Keep your sign-in details to yourself; you are responsible for what is done with your account.</li>
          <li>Do not try to get into other people&apos;s accounts or parts of the site you have not been given access to.</li>
          <li>Do not disrupt the service, probe it for weaknesses without permission, or use it to break the law.</li>
        </ul>

        <h2 className="text-lg font-semibold">Learning content</h2>
        <p>
          Lessons, quizzes and labs are provided for learning. We work to keep them accurate, but they may contain
          mistakes and are not professional advice. Check anything important before you rely on it at work.
        </p>

        <h2 className="text-lg font-semibold">Availability and changes</h2>
        <p>
          The service is provided as it is, may change or go offline while it is being built, and is free of charge. We
          may suspend accounts that break these terms. When the terms change, this page and its version number change too.
        </p>

        <h2 className="text-lg font-semibold">Your data</h2>
        <p>
          How we handle your data is described in the{" "}
          <Link href="/privacy" className="text-accent underline">
            privacy notice
          </Link>
          . To ask a question or close your account, contact the developer.
        </p>
      </div>
    </Page>
  );
}
