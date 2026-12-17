/**
 * Social sign-in ("Continue with Google / GitHub / Apple") through Supabase Auth.
 * Pure helpers only, so they can be unit tested; the routes live in src/app/auth.
 */

/** Providers the app knows how to show, in display order. Each one appears only once it is enabled in Supabase. */
export const OAUTH_PROVIDERS = ["google", "github", "apple"] as const;
export type OAuthProvider = (typeof OAUTH_PROVIDERS)[number];

export const OAUTH_LABELS: Record<OAuthProvider, string> = {
  google: "Google",
  github: "GitHub",
  apple: "Apple",
};

export function isOAuthProvider(value: unknown): value is OAuthProvider {
  return typeof value === "string" && (OAUTH_PROVIDERS as readonly string[]).includes(value);
}

/**
 * Reads the provider list from Supabase's public `GET /auth/v1/settings` answer
 * (`{ external: { google: true, github: false, ... } }`). Unknown shapes give an empty list.
 */
export function enabledProvidersFromSettings(settings: unknown): OAuthProvider[] {
  if (!settings || typeof settings !== "object") return [];
  const external = (settings as { external?: unknown }).external;
  if (!external || typeof external !== "object") return [];
  return OAUTH_PROVIDERS.filter((p) => (external as Record<string, unknown>)[p] === true);
}

type ClaimsLike = {
  app_metadata?: { provider?: unknown } | null;
  user_metadata?: { age_confirmed_18_plus?: unknown; [key: string]: unknown } | null;
} | null | undefined;

/**
 * True for an account that was created through a social provider and has not yet
 * accepted the privacy notice and confirmed the 18+ age limit (the e-mail sign-up
 * form collects both before the account exists; social sign-up cannot).
 * E-mail accounts that later link Google or GitHub keep provider "email" and are never affected.
 */
export function needsOnboarding(claims: ClaimsLike): boolean {
  if (!claims) return false;
  const provider = claims.app_metadata?.provider;
  if (typeof provider !== "string" || provider === "email") return false;
  return claims.user_metadata?.age_confirmed_18_plus !== true;
}
