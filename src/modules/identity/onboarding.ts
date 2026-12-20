"use server";

import { redirect } from "next/navigation";
import { safeNextPath } from "@/lib/security/redirect";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "./access";
import { needsOnboarding } from "./oauth";
import { PRIVACY_NOTICE_VERSION } from "./permissions";
import { onboardingSchema, toFieldErrors, type FormState } from "./schemas";

/**
 * Finishes an account created with Google / GitHub / Apple: records the same
 * privacy-notice consent and 18+ confirmation the e-mail sign-up form collects.
 */
export async function completeOnboarding(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = onboardingSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return toFieldErrors(parsed.error);

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims) redirect("/login");
  const next = safeNextPath(parsed.data.next);

  if (needsOnboarding(claims.claims)) {
    const { error: consentError } = await supabase.rpc("record_consent", {
      p_notice_key: "privacy_notice",
      p_notice_version: PRIVACY_NOTICE_VERSION,
    });
    if (consentError) {
      // 42501: the account has no role that may record consent (for example, an admin removed it).
      if (consentError.code === "42501")
        return {
          error:
            "Your account does not have access to NEXUS 26 at the moment, so we could not save your answers. Ask an administrator to give you the learner role, then try again.",
        };
      return { error: "We could not save your answers. Try again." };
    }

    const { error: nameError } = await supabase.rpc("update_my_profile", { p_display_name: parsed.data.displayName });
    if (nameError) return { error: "We could not save your name. Try again." };

    const { error } = await supabase.auth.updateUser({
      data: { privacy_notice_version: PRIVACY_NOTICE_VERSION, age_confirmed_18_plus: true },
    });
    if (error) return { error: "We could not save your answers. Try again." };
    // Refresh the session so the new answers are in the token the next page reads.
    await supabase.auth.refreshSession();
  }

  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  const access = await getAccess();
  const mustChallenge = aal?.nextLevel === "aal2" && aal.currentLevel !== "aal2";
  if (mustChallenge || access?.needsMfa) redirect(`/auth/mfa?next=${encodeURIComponent(next)}`);
  redirect(next);
}
