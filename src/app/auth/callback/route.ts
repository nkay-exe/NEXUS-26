import { NextResponse, type NextRequest } from "next/server";
import { safeNextPath } from "@/lib/security/redirect";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/modules/identity";
import { needsOnboarding } from "@/modules/identity/oauth";

/**
 * Where Google / GitHub / Apple sign-in returns. Exchanges the one-time code for a
 * session, records the sign-in in the audit log, then applies the same rules as
 * the password sign-in: new social accounts accept the privacy notice first, and
 * staff must pass two-step verification before their rights work.
 *
 * E-mail confirmation and password-reset links use /auth/confirm, not this route.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const next = safeNextPath(searchParams.get("next"));
  const failed = NextResponse.redirect(new URL("/login?error=oauth", request.url));

  // The provider sends ?error=access_denied when the person cancels.
  if (!code || searchParams.has("error") || !/^[A-Za-z0-9_-]{8,512}$/.test(code)) return failed;

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.session) {
    console.error(`oauth: code exchange failed: ${error?.message ?? "no session"}`);
    return failed;
  }

  const { error: auditError } = await supabase.rpc("log_auth_event", { p_action: "auth.sign_in" });
  if (auditError) console.error(`audit: failed to record auth.sign_in: ${auditError.message}`);

  const { data: claims } = await supabase.auth.getClaims();
  if (needsOnboarding(claims?.claims)) {
    return NextResponse.redirect(new URL(`/auth/welcome?next=${encodeURIComponent(next)}`, request.url));
  }

  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  const access = await getAccess();
  const mustChallenge = aal?.nextLevel === "aal2" && aal.currentLevel !== "aal2";
  if (mustChallenge || access?.needsMfa) {
    return NextResponse.redirect(new URL(`/auth/mfa?next=${encodeURIComponent(next)}`, request.url));
  }
  return NextResponse.redirect(new URL(next, request.url));
}
