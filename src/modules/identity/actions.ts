"use server";

import { redirect } from "next/navigation";
import { publicEnv } from "@/lib/env";
import { safeNextPath } from "@/lib/security/redirect";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "./access";
import { PRIVACY_NOTICE_VERSION } from "./permissions";
import {
  displayNameSchema,
  emailOnlySchema,
  newPasswordSchema,
  signInSchema,
  signUpSchema,
  toFieldErrors,
  totpCodeSchema,
  type FormState,
} from "./schemas";

type AuthEvent = "auth.sign_in" | "auth.sign_out" | "auth.mfa_enrolled" | "auth.mfa_verified" | "auth.password_changed";

async function logAuthEvent(supabase: Awaited<ReturnType<typeof createClient>>, action: AuthEvent) {
  const { error } = await supabase.rpc("log_auth_event", { p_action: action });
  // Auditing must not silently fail: surface it in server logs (and Sentry once added).
  if (error) console.error(`audit: failed to record ${action}: ${error.message}`);
}

export async function signIn(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = signInSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return toFieldErrors(parsed.error, formData);

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });
  if (error) {
    if (error.status === 429) return { error: "Too many attempts. Wait a few minutes and try again." };
    // One message for every failure, so the form does not reveal which e-mails have accounts.
    return { error: "E-mail or password is incorrect, or the e-mail address is not confirmed yet." };
  }
  await logAuthEvent(supabase, "auth.sign_in");

  const next = safeNextPath(parsed.data.next);
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  const access = await getAccess();
  const mustChallenge = aal?.nextLevel === "aal2" && aal.currentLevel !== "aal2";
  if (mustChallenge || access?.needsMfa) redirect(`/auth/mfa?next=${encodeURIComponent(next)}`);
  redirect(next);
}

export async function signUp(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = signUpSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return toFieldErrors(parsed.error, formData);

  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${publicEnv().NEXT_PUBLIC_SITE_URL}/auth/confirm?next=/dashboard`,
      data: {
        display_name: parsed.data.displayName,
        privacy_notice_version: PRIVACY_NOTICE_VERSION,
        age_confirmed_18_plus: true,
      },
    },
  });
  if (error) {
    if (error.status === 429) return { error: "Too many attempts. Wait a few minutes and try again." };
    if (error.code === "weak_password") return { fieldErrors: { password: [error.message] }, error: error.message };
    return { error: "We could not create the account. Check the details and try again." };
  }
  return {
    ok: true,
    message: "Check your inbox: we sent a link to confirm your e-mail address. It expires in one hour.",
  };
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await logAuthEvent(supabase, "auth.sign_out");
  await supabase.auth.signOut();
  redirect("/");
}

export async function requestPasswordReset(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = emailOnlySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return toFieldErrors(parsed.error, formData);

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${publicEnv().NEXT_PUBLIC_SITE_URL}/auth/confirm?next=/account/password`,
  });
  if (error?.status === 429) return { error: "Too many attempts. Wait a few minutes and try again." };
  // Same answer whether or not the account exists.
  return {
    ok: true,
    message: "If an account exists for that address, a reset link is on its way. It expires in one hour.",
  };
}

export async function updatePassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = newPasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return toFieldErrors(parsed.error, formData);

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    if (error.code === "reauthentication_needed")
      return { error: "For your security, sign in again (or use a fresh reset link) before changing your password." };
    if (error.code === "same_password") return { error: "Choose a password you have not used here before." };
    return { error: "We could not change the password. Try again." };
  }
  await logAuthEvent(supabase, "auth.password_changed");
  return { ok: true, message: "Your password has been changed." };
}

export async function updateDisplayName(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = displayNameSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return toFieldErrors(parsed.error, formData);
  const supabase = await createClient();
  const { error } = await supabase.rpc("update_my_profile", { p_display_name: parsed.data.displayName });
  if (error) return { error: "We could not save your name. Try again." };
  return { ok: true, message: "Saved." };
}

export type EnrollmentState = FormState & { factorId?: string; qrCode?: string; secret?: string };

/** Starts TOTP enrollment: returns a QR code and secret for the authenticator app. */
export async function startMfaEnrollment(): Promise<EnrollmentState> {
  const supabase = await createClient();
  const { data: factors } = await supabase.auth.mfa.listFactors();
  // Remove abandoned, never-verified attempts so a new one can start.
  for (const f of factors?.all ?? []) {
    if (f.status === "unverified") await supabase.auth.mfa.unenroll({ factorId: f.id });
  }
  const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: "Authenticator app" });
  if (error || !data) return { error: "We could not start MFA setup. Try again." };
  return { factorId: data.id, qrCode: data.totp.qr_code, secret: data.totp.secret };
}

/** Verifies a TOTP code, for first-time enrollment or a sign-in challenge. Promotes the session to aal2. */
export async function verifyMfa(prev: EnrollmentState, formData: FormData): Promise<EnrollmentState> {
  const enrolling = formData.get("purpose") === "enroll";
  const parsed = totpCodeSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ...prev, ...toFieldErrors(parsed.error, formData) };

  const supabase = await createClient();
  const { error } = await supabase.auth.mfa.challengeAndVerify({
    factorId: parsed.data.factorId,
    code: parsed.data.code,
  });
  if (error) {
    if (error.status === 429) return { ...prev, error: "Too many attempts. Wait a minute and try again." };
    return { ...prev, error: "That code did not match. Check your authenticator app and try again." };
  }
  await logAuthEvent(supabase, enrolling ? "auth.mfa_enrolled" : "auth.mfa_verified");
  redirect(safeNextPath(parsed.data.next));
}
