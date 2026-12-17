import type { EmailOtpType } from "@supabase/supabase-js";
import { safeNextPath } from "@/lib/security/redirect";

const ALLOWED_TYPES: readonly EmailOtpType[] = ["email", "signup", "recovery", "email_change"];
const RECOVERY_PATH = "/account/password";

/**
 * What an e-mail link that lands on /auth/confirm asks us to do.
 *
 * Two link formats reach this route:
 *  - our own templates (supabase/templates): `?token_hash=...&type=...`, verified here;
 *  - Supabase's default templates: Supabase verifies the e-mail first, then redirects here with
 *    `?code=...` (PKCE) on success, or with `?error=...&error_code=...` on failure.
 * Supporting both means sign-up and password reset work even before the hosted project's
 * templates have been replaced.
 */
export type ConfirmLink =
  | { kind: "token_hash"; tokenHash: string; type: EmailOtpType; next: string; isRecovery: boolean }
  | { kind: "code"; code: string; next: string; isRecovery: boolean }
  | { kind: "invalid"; next: string; isRecovery: boolean };

export function parseConfirmLink(params: URLSearchParams): ConfirmLink {
  const next = safeNextPath(params.get("next"));
  const type = params.get("type");
  const isRecovery = type === "recovery" || next === RECOVERY_PATH || next.startsWith(`${RECOVERY_PATH}?`);

  if (params.get("error") || params.get("error_code")) return { kind: "invalid", next, isRecovery };

  const tokenHash = params.get("token_hash");
  if (
    tokenHash &&
    type &&
    (ALLOWED_TYPES as readonly string[]).includes(type) &&
    /^[A-Za-z0-9_-]{10,200}$/.test(tokenHash)
  ) {
    return { kind: "token_hash", tokenHash, type: type as EmailOtpType, next, isRecovery };
  }

  const code = params.get("code");
  if (code && /^[A-Za-z0-9_-]{10,200}$/.test(code)) return { kind: "code", code, next, isRecovery };

  return { kind: "invalid", next, isRecovery };
}

/**
 * Where to send someone whose link could not start a session.
 *
 * A `code` only exists after Supabase has already confirmed the e-mail address, so if the
 * exchange fails (typically: the link was opened in a different browser from the one used to
 * sign up) the account is confirmed and the person only needs to sign in.
 */
export function failureRedirect(link: ConfirmLink): string {
  if (link.isRecovery) return "/forgot-password?error=link";
  if (link.kind === "code") return "/login?notice=confirmed";
  return "/login?error=link";
}
